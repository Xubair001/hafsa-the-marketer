"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { SelectField } from "@/components/ui/SelectField";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError } from "@/lib/api-browser";

import { addTeamMember } from "../api/admin-requests";

export const ROLE_OPTIONS = [
  { value: "manager", label: "Manager: runs the catalogue, prices, coupons and pages" },
  { value: "staff", label: "Staff: handles orders, exchanges and stock" },
  { value: "owner", label: "Owner: everything, including the team" },
];

export function TeamMemberForm() {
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
    setIsSaving(true);
    setFormError(undefined);
    setFieldErrors({});
    setSaved(false);
    try {
      await addTeamMember({
        email: text("email"),
        full_name: text("full_name"),
        role: text("role") || "staff",
        password: String(form.get("password") ?? ""),
      });
      setSaved(true);
      formRef.current?.reset();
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
    <form ref={formRef} onSubmit={handleSubmit} noValidate aria-label="Add a team member" className="space-y-4">
      {formError && <p role="alert" className="text-sm text-danger">{formError}</p>}
      {saved && <p role="status" className="text-sm text-success">Added. Share the password with them privately.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Full name" name="full_name" error={error("full_name")} />
        <TextField label="Email" name="email" type="email" required error={error("email")} />
        <SelectField label="Role" name="role" defaultValue="staff" options={ROLE_OPTIONS} error={error("role")} />
        <TextField label="Starting password" name="password" type="password" required autoComplete="new-password" error={error("password")} hint="They can keep using it. At least 8 characters, not a common one." />
      </div>
      <Button type="submit" isLoading={isSaving}>Add to the team</Button>
    </form>
  );
}
