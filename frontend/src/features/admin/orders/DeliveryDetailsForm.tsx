"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError } from "@/lib/api-browser";

import { updateDeliveryDetails } from "../api/admin-requests";

type Details = {
  id: number;
  status: string;
  recipient_name: string;
  phone_number: string;
  line_1: string;
  line_2: string;
  city: string;
  state_or_province: string;
  postal_code: string;
};

const EDITABLE = ["pending", "confirmed"];

/** Lets the owner fix a typo in the recipient or address, until the parcel has been handed to the courier. */
export function DeliveryDetailsForm({ order }: { order: Details }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  if (!EDITABLE.includes(order.status)) return null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    setBusy(true);
    setError(undefined);
    setFieldErrors({});
    try {
      await updateDeliveryDetails(order.id, {
        recipient_name: value("recipient_name"),
        phone_number: value("phone_number"),
        line_1: value("line_1"),
        line_2: value("line_2"),
        city: value("city"),
        state_or_province: value("state_or_province"),
        postal_code: value("postal_code"),
      });
      setOpen(false);
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiRequestError) {
        setFieldErrors(caught.fieldErrors);
        if (Object.keys(caught.fieldErrors).length === 0) setError(caught.message);
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return <Button size="sm" variant="outline" className="mt-4" onClick={() => setOpen(true)}>Edit delivery details</Button>;
  }

  const err = (name: string) => fieldErrors[name]?.[0];
  return (
    <form onSubmit={submit} noValidate aria-label="Edit delivery details" className="mt-4 space-y-3 border-t border-line pt-4">
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <TextField label="Recipient" name="recipient_name" defaultValue={order.recipient_name} error={err("recipient_name")} />
      <TextField label="Phone" name="phone_number" defaultValue={order.phone_number} error={err("phone_number")} />
      <TextField label="Address" name="line_1" defaultValue={order.line_1} error={err("line_1")} />
      <TextField label="Address line 2" name="line_2" defaultValue={order.line_2} error={err("line_2")} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="City" name="city" defaultValue={order.city} error={err("city")} />
        <TextField label="Province" name="state_or_province" defaultValue={order.state_or_province} error={err("state_or_province")} />
      </div>
      <TextField label="Postal code" name="postal_code" defaultValue={order.postal_code} error={err("postal_code")} />
      <div className="flex gap-3">
        <Button type="submit" size="sm" isLoading={busy}>Save details</Button>
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  );
}
