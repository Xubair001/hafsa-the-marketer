"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError } from "@/lib/api-browser";

import { requestPasswordReset } from "../api/auth-requests";

/** Asks for an email address. The answer is the same whether or not an account exists. */
export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    setIsSubmitting(true);
    setError(undefined);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (sent) {
    return (
      <div className="space-y-6 text-center">
        <p role="status" className="border border-line bg-surface px-4 py-3 text-sm">
          If an account exists for that email, a reset link is on its way. Check your inbox and spam folder.
        </p>
        <Link href="/login" className="border-b border-accent text-sm hover:text-accent-strong">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {error && (
        <p role="alert" className="border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
      <TextField label="Email" name="email" type="email" autoComplete="email" required />
      <Button type="submit" size="lg" fullWidth isLoading={isSubmitting}>
        {isSubmitting ? "Sending..." : "Send reset link"}
      </Button>
      <p className="text-center text-sm text-muted">
        <Link href="/login" className="border-b border-accent text-ink hover:text-accent-strong">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
