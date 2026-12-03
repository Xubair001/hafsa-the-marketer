"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError, apiPost } from "@/lib/api-browser";

import type { AdminOrderDetail } from "../types";

type OrderActionsProps = { order: AdminOrderDetail };

const DESTRUCTIVE = new Set(["cancelled", "returned"]);

/** Move the order along, or add a staff note. Cancelling asks for a second click first. */
export function OrderActions({ order }: OrderActionsProps) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<string>();

  async function run(action: () => Promise<unknown>) {
    setIsBusy(true);
    setError(undefined);
    try {
      await action();
      setPendingStatus(undefined);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setIsBusy(false);
    }
  }

  const changeStatus = (status: string, note: string) =>
    run(() => apiPost(`/admin/orders/${order.id}/status/`, { status, note }));

  function handleNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const note = String(new FormData(form).get("note") ?? "").trim();
    if (!note) return;
    void run(async () => {
      await apiPost(`/admin/orders/${order.id}/notes/`, { note });
      form.reset();
    });
  }

  function handleTracking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(() =>
      apiPost(`/admin/orders/${order.id}/tracking/`, {
        courier_name: String(form.get("courier_name") ?? "").trim(),
        tracking_number: String(form.get("tracking_number") ?? "").trim(),
      }),
    );
  }

  const canAddTracking = ["packed", "shipped", "delivered"].includes(order.status);

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">{error}</p>}

      <section aria-labelledby="actions-heading">
        <h2 id="actions-heading" className="mb-3 text-xl">Update order</h2>
        {order.allowed_next_statuses.length === 0 ? (
          <p className="text-sm text-muted">This order is {order.status_label.toLowerCase()}; no further changes are possible.</p>
        ) : pendingStatus ? (
          <div role="alertdialog" aria-label="Confirm" className="space-y-3 border border-danger/40 p-4 text-sm">
            <p>
              {pendingStatus === "cancelled"
                ? "Cancel this order? The items go back on the shelf and this cannot be undone."
                : "Mark this order as returned? The items go back on the shelf."}
            </p>
            <div className="flex gap-3">
              <Button variant="danger" isLoading={isBusy} onClick={() => changeStatus(pendingStatus, "")}>Yes, continue</Button>
              <Button variant="outline" disabled={isBusy} onClick={() => setPendingStatus(undefined)}>Keep order</Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            {order.allowed_next_statuses.map((next) =>
              DESTRUCTIVE.has(next.value) ? (
                <Button key={next.value} variant="danger" disabled={isBusy} onClick={() => setPendingStatus(next.value)}>
                  {next.value === "cancelled" ? "Cancel order" : "Mark as returned"}
                </Button>
              ) : (
                <Button key={next.value} disabled={isBusy} onClick={() => changeStatus(next.value, "")}>
                  Mark as {next.label.toLowerCase()}
                </Button>
              ),
            )}
          </div>
        )}
      </section>

      {canAddTracking && (
        <form onSubmit={handleTracking} className="space-y-3" aria-label="Courier tracking">
          <h2 className="text-xl">Courier tracking</h2>
          <TextField label="Courier" name="courier_name" maxLength={60} required defaultValue={order.courier_name} placeholder="e.g. TCS, Leopards" />
          <TextField label="Tracking number" name="tracking_number" maxLength={60} required defaultValue={order.tracking_number} />
          <Button type="submit" variant="outline" isLoading={isBusy}>Save tracking</Button>
        </form>
      )}

      <form onSubmit={handleNote} className="space-y-3" aria-label="Add a note">
        <TextField label="Add a note to the timeline" name="note" maxLength={255} placeholder="e.g. Customer asked for evening delivery" />
        <Button type="submit" variant="outline" isLoading={isBusy}>Save note</Button>
      </form>
    </div>
  );
}
