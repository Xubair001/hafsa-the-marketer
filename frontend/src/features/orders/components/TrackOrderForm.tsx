"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError } from "@/lib/api-browser";
import { IS_PREVIEW } from "@/lib/config";

import { lookupOrder } from "../api/track-order";

/** Guests type the number and email from their confirmation to see where their order is. */
export function TrackOrderForm() {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsBusy(true);
    setError(undefined);
    try {
      const order = await lookupOrder(String(form.get("order_number") ?? ""), String(form.get("email") ?? ""));
      router.push(`/orders/${order.public_id}`);
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Something went wrong. Please try again.");
      setIsBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} aria-label="Track your order" className="space-y-5">
      <TextField label="Order number" name="order_number" placeholder="HM-000123" required autoComplete="off" />
      <TextField label="Email" name="email" type="email" required autoComplete="email" hint="The email you used at checkout." />
      {error && <p role="alert" className="border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">{error}</p>}
      <Button type="submit" size="lg" fullWidth isLoading={isBusy} disabled={IS_PREVIEW}>
        {IS_PREVIEW ? "Tracking opens at launch" : "Track order"}
      </Button>
    </form>
  );
}
