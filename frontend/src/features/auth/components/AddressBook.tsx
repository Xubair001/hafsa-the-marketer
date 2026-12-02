"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError, apiDelete, apiPost } from "@/lib/api-browser";

import type { Address } from "../types";

/** The customer's saved delivery addresses: add a new one, or remove one. */
export function AddressBook({ addresses }: { addresses: Address[] }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    setIsBusy(true);
    setFormError(undefined);
    setFieldErrors({});
    try {
      await apiPost("/auth/addresses/", {
        recipient_name: text("recipient_name"),
        phone_number: text("phone_number").replace(/[\s-]/g, ""),
        line_1: text("line_1"),
        line_2: text("line_2"),
        city: text("city"),
        state_or_province: text("state_or_province"),
        postal_code: text("postal_code"),
        country_code: "PK",
      });
      formRef.current?.reset();
      router.refresh();
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setFieldErrors(error.fieldErrors);
        if (Object.keys(error.fieldErrors).length === 0) setFormError(error.message);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
    } finally {
      setIsBusy(false);
    }
  }

  async function handleRemove(address: Address) {
    setIsBusy(true);
    setFormError(undefined);
    try {
      await apiDelete(`/auth/addresses/${address.id}/`);
      router.refresh();
    } catch {
      setFormError("Could not remove that address. Please try again.");
    } finally {
      setIsBusy(false);
    }
  }

  const error = (name: string) => fieldErrors[name]?.[0];

  return (
    <div className="space-y-6">
      {formError && <p role="alert" className="border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">{formError}</p>}
      {addresses.length === 0 ? (
        <p className="text-sm text-muted">No saved addresses yet.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {addresses.map((address) => (
            <li key={address.id} className="flex flex-col justify-between gap-3 border border-line p-4 text-sm">
              <div>
                <p className="font-medium">
                  {address.recipient_name}
                  {address.is_default && <span className="ml-2 text-xs uppercase tracking-[0.15em] text-accent-strong">Default</span>}
                </p>
                <p className="text-muted">{address.line_1}{address.line_2 && `, ${address.line_2}`}, {address.city}</p>
                <p className="text-muted">{address.phone_number}</p>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleRemove(address)}
                aria-label={`Remove address for ${address.recipient_name}, ${address.city}`}
                className="self-start text-xs uppercase tracking-[0.15em] text-danger hover:underline disabled:opacity-50"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <details className="border border-dashed border-line p-4">
        <summary className="cursor-pointer text-xs font-medium uppercase tracking-[0.18em]">+ Add an address</summary>
        <form ref={formRef} onSubmit={handleAdd} noValidate className="mt-4 space-y-4" aria-label="Add an address">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Full name" name="recipient_name" autoComplete="name" required error={error("recipient_name")} />
            <TextField label="Mobile number" name="phone_number" type="tel" autoComplete="tel" required placeholder="+923001234567" error={error("phone_number")} />
          </div>
          <TextField label="Address" name="line_1" autoComplete="address-line1" required error={error("line_1")} />
          <TextField label="Apartment, floor, landmark (optional)" name="line_2" autoComplete="address-line2" error={error("line_2")} />
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="City" name="city" autoComplete="address-level2" required error={error("city")} />
            <TextField label="Province (optional)" name="state_or_province" autoComplete="address-level1" error={error("state_or_province")} />
            <TextField label="Postal code (optional)" name="postal_code" autoComplete="postal-code" error={error("postal_code")} />
          </div>
          <Button type="submit" disabled={isBusy}>{isBusy ? "Saving..." : "Save address"}</Button>
        </form>
      </details>
    </div>
  );
}
