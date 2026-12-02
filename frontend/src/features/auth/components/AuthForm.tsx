"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError } from "@/lib/api-browser";

import { login, register } from "../api/auth-requests";
import { resetWishlist } from "@/features/wishlist/wishlist-store";

import { safeRedirectPath } from "../lib/safe-redirect";

type AuthFormProps = { mode: "login" | "register" };

const COPY = {
  login: {
    submit: "Sign in",
    submitting: "Signing in...",
    switchPrompt: "New here?",
    switchLabel: "Create an account",
    switchHref: "/register",
  },
  register: {
    submit: "Create account",
    submitting: "Creating account...",
    switchPrompt: "Already have an account?",
    switchLabel: "Sign in",
    switchHref: "/login",
  },
} as const;

/** Sign-in and sign-up share one form: the server stays the source of truth for validation. */
export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  // Signing in can return the person to where they were heading (for example the admin area).
  const redirectTo = safeRedirectPath(useSearchParams().get("next") ?? undefined);
  const [formError, setFormError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const copy = COPY[mode];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const fullName = String(form.get("full_name") ?? "").trim();

    setIsSubmitting(true);
    setFormError(undefined);
    setFieldErrors({});
    try {
      if (mode === "login") {
        await login({ email, password });
      } else {
        await register({ email, password, full_name: fullName || undefined });
      }
      resetWishlist();
      router.push(redirectTo);
      router.refresh();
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
          {formError}
        </p>
      )}
      {mode === "register" && (
        <TextField
          label="Full name"
          name="full_name"
          autoComplete="name"
          error={fieldErrors.full_name?.[0]}
        />
      )}
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        error={fieldErrors.email?.[0]}
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete={mode === "login" ? "current-password" : "new-password"}
        required
        hint={mode === "register" ? "At least 8 characters. Avoid common passwords." : undefined}
        error={fieldErrors.password?.[0]}
      />
      <Button type="submit" size="lg" fullWidth isLoading={isSubmitting}>
        {isSubmitting ? copy.submitting : copy.submit}
      </Button>
      <p className="text-center text-sm text-muted">
        {copy.switchPrompt}{" "}
        <Link href={copy.switchHref} className="border-b border-accent text-ink hover:text-accent-strong">
          {copy.switchLabel}
        </Link>
      </p>
    </form>
  );
}
