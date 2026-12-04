"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError } from "@/lib/api-browser";

import { addRedirect } from "../api/admin-requests";

export function RedirectForm() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    setBusy(true);
    setFormError(undefined);
    setFieldErrors({});
    setSaved(false);
    try {
      await addRedirect({ from_path: text("from_path"), to_path: text("to_path"), is_permanent: form.get("is_permanent") === "on" });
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
      setBusy(false);
    }
  }

  const error = (name: string) => fieldErrors[name]?.[0];
  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate aria-label="Add a redirect" className="space-y-4">
      {formError && <p role="alert" className="text-sm text-danger">{formError}</p>}
      {saved && <p role="status" className="text-sm text-success">Saved.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Old address" name="from_path" required placeholder="/products/old-name" error={error("from_path")} hint="The part after the website name." />
        <TextField label="New address" name="to_path" required placeholder="/collections/all" error={error("to_path")} hint="A page on this site, or a full https:// link." />
      </div>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="is_permanent" defaultChecked className="h-4 w-4 accent-ink" />
        Permanent move (tells Google to use the new address)
      </label>
      <Button type="submit" isLoading={busy}>Add redirect</Button>
    </form>
  );
}
