"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError, apiPost } from "@/lib/api-browser";

import type { AdminExchange } from "../types";

const BUTTON_LABELS: Record<string, string> = {
  approved: "Approve",
  rejected: "Decline",
  completed: "Mark as completed",
};

/** Approve, decline or complete one exchange request, with an optional note for the customer. */
export function ExchangeActions({ exchange }: { exchange: AdminExchange }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [busyStatus, setBusyStatus] = useState<string>();

  async function decide(status: string, form: HTMLFormElement | null) {
    const note = String(new FormData(form ?? undefined).get("staff_note") ?? "").trim();
    setBusyStatus(status);
    setError(undefined);
    try {
      await apiPost(`/admin/exchanges/${exchange.id}/resolve/`, { status, staff_note: note });
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Something went wrong.");
    } finally {
      setBusyStatus(undefined);
    }
  }

  if (exchange.allowed_next_statuses.length === 0) return null;

  return (
    <form onSubmit={(event) => event.preventDefault()} aria-label={`Decide exchange ${exchange.id}`} className="mt-4 space-y-3 border-t border-line pt-4">
      <TextField label="Note to the customer (optional)" name="staff_note" maxLength={500} defaultValue={exchange.staff_note} />
      <div className="flex flex-wrap gap-3">
        {exchange.allowed_next_statuses.map((next) => (
          <Button
            key={next.value}
            variant={next.value === "rejected" ? "danger" : next.value === "completed" ? "primary" : "outline"}
            size="sm"
            isLoading={busyStatus === next.value}
            disabled={busyStatus !== undefined}
            onClick={(event) => void decide(next.value, event.currentTarget.form)}
          >
            {BUTTON_LABELS[next.value] ?? next.label}
          </Button>
        ))}
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </form>
  );
}
