"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { SelectField } from "@/components/ui/SelectField";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError } from "@/lib/api-browser";

import { requestExchange } from "../api/exchange-requests";
import { EXCHANGE_REASONS, type ExchangeOptions } from "../types";

type ExchangeSectionProps = { orderId: string; options: ExchangeOptions; isSignedIn: boolean };

const formatDate = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" }).format(new Date(iso));

/** Past requests, and a form to ask for another size on a delivered piece. */
export function ExchangeSection({ orderId, options, isSignedIn }: ExchangeSectionProps) {
  const router = useRouter();
  const [openItemId, setOpenItemId] = useState<number>();
  const [error, setError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>, itemId: number) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsBusy(true);
    setError(undefined);
    try {
      await requestExchange({
        order: orderId,
        item_id: itemId,
        requested_size: String(form.get("requested_size") ?? ""),
        reason: String(form.get("reason") ?? ""),
        note: String(form.get("note") ?? ""),
        email: String(form.get("email") ?? ""),
      });
      setOpenItemId(undefined);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setIsBusy(false);
    }
  }

  if (options.deadline === null && options.requests.length === 0) return null;

  return (
    <section aria-labelledby="exchange-heading" className="mt-12 border-t border-line pt-8">
      <h2 id="exchange-heading" className="mb-2 text-2xl">Exchanges</h2>

      {options.requests.length > 0 && (
        <ul className="mb-6 divide-y divide-line border-y border-line text-sm">
          {options.requests.map((request) => (
            <li key={request.id} className="py-3">
              <p>
                <strong>{request.product_name}</strong>: size {request.current_size} to size {request.requested_size}{" "}
                <span className="text-muted">({request.reason_label})</span>
              </p>
              <p className="text-muted">Status: {request.status_label}{request.staff_note && ` — ${request.staff_note}`}</p>
            </li>
          ))}
        </ul>
      )}

      {options.deadline !== null && (
        <>
          <p className="mb-4 text-sm text-muted">
            Wrong size? You can ask to exchange a piece until {formatDate(options.deadline)} ({options.window_days} days after delivery).
          </p>
          <ul className="space-y-3">
            {options.items.map((item) => (
              <li key={item.id} className="border border-line p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span>{item.product_name} <span className="text-muted">(size {item.size})</span></span>
                  {item.has_open_request ? (
                    <span className="text-muted">Exchange in progress</span>
                  ) : item.available_sizes.length === 0 ? (
                    <span className="text-muted">No other size in stock</span>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      aria-expanded={openItemId === item.id}
                      onClick={() => {
                        setError(undefined);
                        setOpenItemId(openItemId === item.id ? undefined : item.id);
                      }}
                    >
                      Request exchange
                    </Button>
                  )}
                </div>
                {openItemId === item.id && (
                  <form onSubmit={(event) => handleSubmit(event, item.id)} aria-label={`Exchange ${item.product_name}`} className="mt-4 space-y-4 border-t border-line pt-4">
                    <SelectField
                      label="New size"
                      name="requested_size"
                      required
                      options={item.available_sizes.map((size) => ({ value: size, label: size }))}
                      placeholder="Choose a size"
                    />
                    <SelectField label="Reason" name="reason" required options={EXCHANGE_REASONS} placeholder="Choose a reason" />
                    <TextField label="Anything we should know? (optional)" name="note" maxLength={500} />
                    {!isSignedIn && (
                      <TextField label="Email you ordered with" name="email" type="email" required autoComplete="email" hint="We use it to confirm the order is yours." />
                    )}
                    {error && <p role="alert" className="text-danger">{error}</p>}
                    <Button type="submit" isLoading={isBusy}>Send request</Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
