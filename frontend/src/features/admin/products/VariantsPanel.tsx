"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { SelectField } from "@/components/ui/SelectField";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError } from "@/lib/api-browser";

import { addVariant, adjustStock, updateVariant } from "../api/admin-requests";
import { minorToRupees, rupeesToMinor } from "../lib/format";
import { SIZE_OPTIONS, type AdminProductDetail, type AdminVariant } from "../types";

const sizeLabel = (size: string) => SIZE_OPTIONS.find((option) => option.value === size)?.label ?? size;

function messageFrom(error: unknown): string {
  return error instanceof ApiRequestError ? error.message : "Something went wrong. Please try again.";
}

export function VariantsPanel({ product }: { product: AdminProductDetail }) {
  const usedSizes = new Set(product.variants.map((variant) => variant.size));
  const freeSizes = SIZE_OPTIONS.filter((option) => !usedSizes.has(option.value));

  return (
    <div className="space-y-6">
      {product.variants.length === 0 && (
        <p className="text-sm text-muted">No sizes yet. Add at least one to be able to publish this product.</p>
      )}
      <ul className="space-y-4">
        {product.variants.map((variant) => (
          <VariantRow key={`${variant.id}-${variant.price_minor}-${variant.compare_at_price_minor}-${variant.is_active}`} variant={variant} />
        ))}
      </ul>
      {freeSizes.length > 0 && <AddSizeForm product={product} freeSizes={freeSizes.map((s) => ({ ...s }))} />}
    </div>
  );
}

function VariantRow({ variant }: { variant: AdminVariant }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string }>();
  const [isBusy, setIsBusy] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const price = rupeesToMinor(String(form.get("price") ?? ""));
    if (!price) return setMessage({ tone: "error", text: "Enter a selling price." });
    setIsBusy(true);
    setMessage(undefined);
    try {
      await updateVariant(variant.id, {
        price_minor: price,
        compare_at_price_minor: rupeesToMinor(String(form.get("compare") ?? "")),
        is_active: form.get("active") === "on",
      });
      setMessage({ tone: "ok", text: "Saved." });
      router.refresh();
    } catch (error) {
      setMessage({ tone: "error", text: messageFrom(error) });
    } finally {
      setIsBusy(false);
    }
  }

  async function changeStock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const form = new FormData(event.currentTarget);
    const quantity = Number(form.get("quantity"));
    if (!Number.isInteger(quantity) || quantity < 1) return setMessage({ tone: "error", text: "Enter how many units." });
    setIsBusy(true);
    setMessage(undefined);
    try {
      await adjustStock(variant.id, {
        action: submitter?.value === "remove" ? "remove" : "add",
        quantity,
        reason: submitter?.value === "remove" ? "damaged" : "received",
      });
      setMessage({ tone: "ok", text: "Stock updated." });
      router.refresh();
    } catch (error) {
      setMessage({ tone: "error", text: messageFrom(error) });
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <li className="border border-line p-4" aria-label={`Size ${sizeLabel(variant.size)}`}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-xl">{sizeLabel(variant.size)} <span className="font-sans text-xs text-muted">{variant.sku}</span></h3>
        <p className="text-sm">
          <span className="font-medium">{variant.available}</span> available
          <span className="text-muted"> &middot; {variant.on_hand} on hand, {variant.reserved} held in checkouts</span>
        </p>
      </div>

      <form onSubmit={save} className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto_auto]" aria-label={`Price for ${sizeLabel(variant.size)}`}>
        <TextField label="Selling price (Rs.)" name="price" inputMode="decimal" defaultValue={minorToRupees(variant.price_minor)} />
        <TextField label="Original price (optional)" name="compare" inputMode="decimal" defaultValue={minorToRupees(variant.compare_at_price_minor)} />
        <label className="flex items-center gap-2 pb-3 text-sm">
          <input type="checkbox" name="active" defaultChecked={variant.is_active} className="h-4 w-4 accent-ink" /> For sale
        </label>
        <Button type="submit" variant="outline" isLoading={isBusy} className="mb-1">Save price</Button>
      </form>

      <form onSubmit={changeStock} className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4" aria-label={`Stock for ${sizeLabel(variant.size)}`}>
        <TextField label="Units" name="quantity" type="number" min={1} className="w-28" />
        <Button type="submit" name="action" value="add" disabled={isBusy} className="mb-1">Add stock</Button>
        <Button type="submit" name="action" value="remove" variant="outline" disabled={isBusy} className="mb-1">Remove (damaged)</Button>
      </form>

      {message && (
        <p role={message.tone === "error" ? "alert" : "status"} className={`mt-3 text-sm ${message.tone === "error" ? "text-danger" : "text-success"}`}>
          {message.text}
        </p>
      )}
    </li>
  );
}

function AddSizeForm({ product, freeSizes }: { product: AdminProductDetail; freeSizes: { value: string; label: string }[] }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const size = String(form.get("size") ?? "");
    const price = rupeesToMinor(String(form.get("price") ?? ""));
    if (!size) return setError("Choose a size.");
    if (!price) return setError("Enter a selling price.");

    setIsBusy(true);
    setError(undefined);
    try {
      const sku = String(form.get("sku") ?? "").trim() || `${product.code}-${size}`;
      const updated = await addVariant(product.id, {
        sku,
        size,
        price_minor: price,
        compare_at_price_minor: rupeesToMinor(String(form.get("compare") ?? "")),
        is_active: true,
      });
      const startingUnits = Number(form.get("units") || 0);
      const created = updated.variants.find((variant) => variant.sku === sku);
      if (created && startingUnits > 0) {
        await adjustStock(created.id, { action: "add", quantity: startingUnits, reason: "received", note: "Opening stock" });
      }
      formElement.reset();
      router.refresh();
    } catch (caught) {
      setError(messageFrom(caught));
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 border border-dashed border-line p-4" aria-label="Add a size">
      <h3 className="text-xl">Add a size</h3>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <SelectField label="Size" name="size" options={freeSizes} placeholder="Choose" />
        <TextField label="Selling price (Rs.)" name="price" inputMode="decimal" />
        <TextField label="Original price" name="compare" inputMode="decimal" />
        <TextField label="Opening stock" name="units" type="number" min={0} />
        <TextField label="SKU (optional)" name="sku" placeholder={`${product.code}-…`} />
      </div>
      <Button type="submit" isLoading={isBusy}>{isBusy ? "Adding..." : "Add size"}</Button>
    </form>
  );
}

