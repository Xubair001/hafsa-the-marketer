"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError } from "@/lib/api-browser";

import { updateProfile } from "../api/auth-requests";
import type { User } from "../types";

/** The customer's name and mobile number. Their email is their sign-in, so it is shown, not edited. */
export function ProfileForm({ user }: { user: User }) {
  const router = useRouter();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string }>();
  const [isBusy, setIsBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsBusy(true);
    setMessage(undefined);
    setFieldErrors({});
    try {
      const phone = String(form.get("phone_number") ?? "").replace(/[\s-]/g, "");
      await updateProfile({ full_name: String(form.get("full_name") ?? "").trim(), phone_number: phone || null });
      setMessage({ kind: "ok", text: "Your details are saved." });
      router.refresh();
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setFieldErrors(error.fieldErrors);
        setMessage({ kind: "error", text: Object.keys(error.fieldErrors).length ? "Please check the highlighted fields." : error.message });
      } else {
        setMessage({ kind: "error", text: "Something went wrong. Please try again." });
      }
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} aria-label="Your details" className="space-y-4">
      <TextField label="Email" value={user.email} readOnly hint="This is how you sign in." />
      <TextField label="Full name" name="full_name" defaultValue={user.full_name} autoComplete="name" error={fieldErrors.full_name?.[0]} />
      <TextField label="Mobile number" name="phone_number" defaultValue={user.phone_number ?? ""} autoComplete="tel" placeholder="+923001234567" error={fieldErrors.phone_number?.[0]} />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" isLoading={isBusy}>Save details</Button>
        {message && (
          <p role={message.kind === "error" ? "alert" : "status"} className={`text-sm ${message.kind === "ok" ? "text-success" : "text-danger"}`}>
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}
