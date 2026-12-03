"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { ApiRequestError } from "@/lib/api-browser";

import { adjustStock } from "../api/admin-requests";

/** Add units to one size without leaving the stock list. */
export function StockQuickAdd({ variantId, label }: { variantId: number; label: string }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const quantity = Number(new FormData(form).get("quantity"));
    if (!Number.isInteger(quantity) || quantity < 1) return;
    setIsBusy(true);
    setError(undefined);
    try {
      await adjustStock(variantId, { action: "add", quantity, reason: "received" });
      form.reset();
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Could not add stock.");
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} aria-label={`Add stock for ${label}`} className="flex items-center justify-end gap-2">
      <input name="quantity" type="number" min={1} max={9999} required aria-label={`Units to add for ${label}`} placeholder="Qty" className="w-20 rounded-lg border border-line bg-canvas px-2 py-1.5 text-sm outline-none focus:border-ink" />
      <Button type="submit" size="sm" variant="outline" isLoading={isBusy}>Add</Button>
      {error && <span role="alert" className="text-xs text-danger">{error}</span>}
    </form>
  );
}
