"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { ApiRequestError } from "@/lib/api-browser";
import { IS_PREVIEW } from "@/lib/config";

import { requestStockAlert } from "../api/stock-alerts";

type NotifyMeFormProps = { variantId: number; sizeLabel: string };

/** Shown for a sold-out size: leave an email and we write when it is back. */
export function NotifyMeForm({ variantId, sizeLabel }: NotifyMeFormProps) {
  const [message, setMessage] = useState<string>();
  const [error, setError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "");
    setIsBusy(true);
    setError(undefined);
    try {
      setMessage((await requestStockAlert(variantId, email)).message);
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setIsBusy(false);
    }
  }

  if (message) return <p role="status" className="border border-line bg-surface px-4 py-3 text-sm text-success">{message}</p>;

  return (
    <form onSubmit={handleSubmit} aria-label={`Notify me when size ${sizeLabel} is back`} className="space-y-3 border border-line bg-surface p-4">
      <p className="text-sm">Size {sizeLabel} is sold out. Leave your email and we will tell you when it is back.</p>
      <div className="flex gap-2">
        <label htmlFor={`notify-email-${variantId}`} className="sr-only">Your email</label>
        <input
          id={`notify-email-${variantId}`}
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          className="min-w-0 flex-1 border border-line bg-canvas px-3 py-2 text-sm outline-none hover:border-muted focus:border-ink focus:ring-3 focus:ring-accent/20"
        />
        <Button type="submit" size="sm" isLoading={isBusy} disabled={IS_PREVIEW}>Notify me</Button>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </form>
  );
}
