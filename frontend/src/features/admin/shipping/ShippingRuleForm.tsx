"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

import { Button, TextButton } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError } from "@/lib/api-browser";

import { createShippingRule, deleteShippingRule, updateShippingRule, type ShippingRulePayload } from "../api/admin-requests";
import { minorToRupees, rupeesToMinor } from "../lib/format";
import type { AdminShippingRule } from "../types";

export function ShippingRuleForm({ rule }: { rule?: AdminShippingRule }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const payload: ShippingRulePayload = {
      name: text("name"),
      country_code: text("country_code").toUpperCase(),
      fee_minor: rupeesToMinor(text("fee")) ?? 0,
      free_over_minor: rupeesToMinor(text("free_over")),
      is_active: form.get("is_active") === "on",
    };
    setIsSaving(true);
    setFormError(undefined);
    setFieldErrors({});
    setSaved(false);
    try {
      if (rule) await updateShippingRule(rule.id, payload);
      else await createShippingRule(payload);
      setSaved(true);
      if (!rule) formRef.current?.reset();
      router.refresh();
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setFieldErrors(error.fieldErrors);
        if (Object.keys(error.fieldErrors).length === 0) setFormError(error.message);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!rule || !window.confirm(`Remove the delivery price for ${rule.name}?`)) return;
    try {
      await deleteShippingRule(rule.id);
      router.refresh();
    } catch {
      setFormError("Could not remove it. Please try again.");
    }
  }

  const error = (name: string) => fieldErrors[name]?.[0];

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4" aria-label={rule ? `Edit ${rule.name}` : "Add a delivery price"}>
      {formError && <p role="alert" className="border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">{formError}</p>}
      {saved && <p role="status" className="text-sm text-success">Saved.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Name" name="name" required defaultValue={rule?.name} error={error("name")} />
        <TextField label="Country code" name="country_code" required maxLength={2} defaultValue={rule?.country_code} error={error("country_code")} hint='Two letters, for example PK or AE. Use * for every other country.' />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Delivery fee (Rs.)" name="fee" type="number" min={0} defaultValue={minorToRupees(rule?.fee_minor ?? 0)} error={error("fee_minor")} hint="0 means free delivery." />
        <TextField label="Free delivery from (Rs.)" name="free_over" type="number" min={0} defaultValue={minorToRupees(rule?.free_over_minor)} error={error("free_over_minor")} hint="Orders at or above this amount ship free. Empty: never free." />
      </div>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="is_active" defaultChecked={rule?.is_active ?? true} className="h-4 w-4 accent-ink" />
        Active
      </label>
      <div className="flex items-center gap-6">
        <Button type="submit" isLoading={isSaving}>{isSaving ? "Saving..." : rule ? "Save changes" : "Add delivery price"}</Button>
        {rule && <TextButton tone="danger" onClick={() => void handleDelete()}>Remove</TextButton>}
      </div>
    </form>
  );
}
