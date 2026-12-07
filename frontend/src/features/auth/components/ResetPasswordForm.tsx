"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError } from "@/lib/api-browser";

import { resetPassword } from "../api/auth-requests";

/** Chooses a new password using the uid and token from the emailed link. */
export function ResetPasswordForm() {
  const params = useSearchParams();
  const uid = params.get("uid");
  const token = params.get("token");
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!uid || !token) {
    return (
      <p role="alert" className="border border-danger/40 bg-danger/5 px-4 py-3 text-center text-sm text-danger">
        This reset link is incomplete. <Link href="/forgot-password" className="underline">Ask for a new one</Link>.
      </p>
    );
  }

  if (done) {
    return (
      <div className="space-y-6 text-center">
        <p role="status" className="border border-line bg-surface px-4 py-3 text-sm">
          Your password has been changed.
        </p>
        <Link href="/login" className="border-b border-accent text-sm hover:text-accent-strong">
          Sign in
        </Link>
      </div>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!uid || !token) return;
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    setIsSubmitting(true);
    setFormError(undefined);
    setFieldErrors({});
    try {
      await resetPassword({ uid, token, password });
      setDone(true);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setFieldErrors(error.fieldErrors);
        setFormError(Object.keys(error.fieldErrors).length > 0 ? undefined : error.message);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError && (
        <p role="alert" className="border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">
          {formError} <Link href="/forgot-password" className="underline">Ask for a new link</Link>.
        </p>
      )}
      <TextField
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        hint="At least 8 characters. Avoid common passwords."
        error={fieldErrors.password?.[0]}
      />
      <Button type="submit" size="lg" fullWidth isLoading={isSubmitting}>
        {isSubmitting ? "Saving..." : "Change password"}
      </Button>
    </form>
  );
}
