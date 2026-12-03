"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { SelectField } from "@/components/ui/SelectField";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError } from "@/lib/api-browser";

import { createCoupon, updateCoupon, type CouponPayload } from "../api/admin-requests";
import { minorToRupees, rupeesToMinor } from "../lib/format";
import type { AdminCoupon } from "../types";

/** A date-time from the API as the value a datetime-local input expects (Pakistan time). */
function toInputValue(iso: string | null): string {
  if (!iso) return "";
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).format(new Date(iso));
  return parts.replace(" ", "T");
}

/** What a datetime-local input holds (Pakistan time, UTC+5) as the ISO time the API expects. */
function fromInputValue(value: string): string | null {
  return value ? new Date(`${value}:00+05:00`).toISOString() : null;
}

export function CouponForm({ coupon }: { coupon?: AdminCoupon }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [kind, setKind] = useState<"percent" | "fixed">(coupon?.kind ?? "percent");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const rawValue = text("value");
    const payload: CouponPayload = {
      code: text("code"),
      description: text("description"),
      kind,
      value: kind === "fixed" ? (rupeesToMinor(rawValue) ?? 0) : Number(rawValue),
      min_subtotal_minor: rupeesToMinor(text("min_subtotal")) ?? 0,
      max_discount_minor: kind === "percent" ? rupeesToMinor(text("max_discount")) : null,
      starts_at: fromInputValue(text("starts_at")),
      ends_at: fromInputValue(text("ends_at")),
      usage_limit: text("usage_limit") === "" ? null : Number(text("usage_limit")),
      is_active: form.get("is_active") === "on",
    };
    setIsSaving(true);
    setFormError(undefined);
    setFieldErrors({});
    setSaved(false);
    try {
      if (coupon) await updateCoupon(coupon.id, payload);
      else await createCoupon(payload);
      setSaved(true);
      if (!coupon) formRef.current?.reset();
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

  const error = (name: string) => fieldErrors[name]?.[0];

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4" aria-label={coupon ? `Edit ${coupon.code}` : "Add a coupon"}>
      {formError && <p role="alert" className="border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">{formError}</p>}
      {saved && <p role="status" className="text-sm text-success">Saved.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Code" name="code" required defaultValue={coupon?.code} error={error("code")} hint="What customers type, for example EID25." />
        <TextField label="Description (for you)" name="description" defaultValue={coupon?.description} error={error("description")} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField
          label="Type"
          name="kind"
          value={kind}
          onChange={(event) => setKind(event.target.value as "percent" | "fixed")}
          options={[{ value: "percent", label: "Percent off" }, { value: "fixed", label: "Rupees off" }]}
          error={error("kind")}
        />
        <TextField
          label={kind === "percent" ? "Percent off" : "Rupees off"}
          name="value"
          type="number"
          min={1}
          max={kind === "percent" ? 100 : undefined}
          required
          defaultValue={coupon ? (kind === "fixed" ? minorToRupees(coupon.value) : coupon.value) : ""}
          error={error("value")}
        />
        {kind === "percent" && (
          <TextField label="Most it can take off (Rs.)" name="max_discount" type="number" min={0} defaultValue={minorToRupees(coupon?.max_discount_minor)} error={error("max_discount_minor")} hint="Empty: no limit." />
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="Minimum spend (Rs.)" name="min_subtotal" type="number" min={0} defaultValue={minorToRupees(coupon?.min_subtotal_minor ?? 0)} error={error("min_subtotal_minor")} />
        <TextField label="Total uses allowed" name="usage_limit" type="number" min={1} defaultValue={coupon?.usage_limit ?? ""} error={error("usage_limit")} hint="Empty: unlimited." />
        <span aria-hidden className="hidden sm:block" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Starts (optional)" name="starts_at" type="datetime-local" defaultValue={toInputValue(coupon?.starts_at ?? null)} error={error("starts_at")} />
        <TextField label="Ends (optional)" name="ends_at" type="datetime-local" defaultValue={toInputValue(coupon?.ends_at ?? null)} error={error("ends_at")} />
      </div>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="is_active" defaultChecked={coupon?.is_active ?? true} className="h-4 w-4 accent-ink" />
        Active (customers can use it)
      </label>
      <Button type="submit" isLoading={isSaving}>{isSaving ? "Saving..." : coupon ? "Save changes" : "Add coupon"}</Button>
    </form>
  );
}
