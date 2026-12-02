"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { TextAreaField } from "@/components/ui/TextAreaField";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError, apiPost } from "@/lib/api-browser";

export function ContactForm() {
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string>();
  const [isSent, setIsSent] = useState(false);
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();

    setIsSending(true);
    setFormError(undefined);
    setFieldErrors({});
    try {
      await apiPost("/contact/", {
        name: text("name"),
        email: text("email"),
        phone_number: text("phone_number").replace(/[\s-]/g, ""),
        message: text("message"),
        website: text("website"),
      });
      setIsSent(true);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setFieldErrors(error.fieldErrors);
        if (Object.keys(error.fieldErrors).length === 0) setFormError(error.message);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
    } finally {
      setIsSending(false);
    }
  }

  if (isSent) {
    return (
      <div role="status" className="border border-success/40 bg-success/5 p-6">
        <h2 className="mb-2 text-2xl">Thank you, we have your message</h2>
        <p className="text-sm text-muted">We will reply to the email address you gave us as soon as we can.</p>
      </div>
    );
  }

  const error = (name: string) => fieldErrors[name]?.[0];

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5" aria-label="Contact form">
      {formError && <p role="alert" className="border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">{formError}</p>}
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Your name" name="name" autoComplete="name" required error={error("name")} />
        <TextField label="Email" name="email" type="email" autoComplete="email" required error={error("email")} />
      </div>
      <TextField label="Phone (optional)" name="phone_number" type="tel" autoComplete="tel" placeholder="+923001234567" error={error("phone_number")} />
      <TextAreaField label="Your message" name="message" required rows={6} maxLength={2000} error={error("message")} hint="Please include your order number if you are asking about an order." />
      {/* Real visitors never see or fill this. Bots that fill every field give themselves away. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Leave this empty
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <Button type="submit" size="lg" isLoading={isSending}>{isSending ? "Sending..." : "Send message"}</Button>
    </form>
  );
}
