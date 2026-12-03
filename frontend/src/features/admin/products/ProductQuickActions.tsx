"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { ApiRequestError } from "@/lib/api-browser";

import { bulkProducts, deleteProduct, duplicateProduct, type BulkResult } from "../api/admin-requests";
import type { AdminProductDetail } from "../types";
import { BulkResultNote } from "./BulkResultNote";

/** Owner shortcuts for one product: run or end a sale, change every price at once, copy it, or delete it. */
export function ProductQuickActions({ product }: { product: AdminProductDetail }) {
  const router = useRouter();
  const [sale, setSale] = useState("");
  const [change, setChange] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<{ data: BulkResult; verb: string }>();
  const onSale = product.variants.some((variant) => variant.compare_at_price_minor !== null);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    setResult(undefined);
    try {
      await work();
    } catch (caught) {
      const detail = caught instanceof ApiRequestError ? Object.values(caught.fieldErrors).flat()[0] ?? caught.message : undefined;
      setError(detail ?? "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const bulk = (action: "start_sale" | "end_sale" | "change_price", verb: string, percent?: number) =>
    run(async () => {
      setResult({ data: await bulkProducts({ ids: [product.id], action, percent }), verb });
      setSale("");
      setChange("");
      router.refresh();
    });

  const field = "mt-1 block w-24 rounded-lg border border-line bg-canvas px-2 py-1.5 text-sm outline-none focus:border-ink";

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {result && <BulkResultNote result={result.data} verb={result.verb} />}

      <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
        <div className="flex items-end gap-2">
          <label className="text-xs text-muted">Sale: % off every size
            <input value={sale} onChange={(event) => setSale(event.target.value)} inputMode="numeric" placeholder="20" aria-label="Sale percent off" className={field} />
          </label>
          <Button size="sm" disabled={busy || !sale} onClick={() => bulk("start_sale", "Sale started", Number(sale))}>Start sale</Button>
          {onSale && <Button size="sm" variant="outline" disabled={busy} onClick={() => bulk("end_sale", "Sale ended")}>End sale</Button>}
        </div>
        <div className="flex items-end gap-2">
          <label className="text-xs text-muted">Change all prices by %
            <input value={change} onChange={(event) => setChange(event.target.value)} inputMode="numeric" placeholder="+10 or -5" aria-label="Price change percent" className={field} />
          </label>
          <Button size="sm" variant="outline" disabled={busy || !change} onClick={() => bulk("change_price", "Prices changed", Number(change))}>Change prices</Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <Button size="sm" variant="outline" disabled={busy} onClick={() => run(async () => router.push(`/admin/products/${(await duplicateProduct(product.id)).id}`))}>
          Duplicate as a draft
        </Button>
        <Button size="sm" variant="danger" disabled={busy} onClick={() => setConfirmingDelete(true)}>Delete product</Button>
        <span className="text-xs text-muted">A copy keeps the sizes and prices, but not photos or stock.</span>
      </div>

      {confirmingDelete && (
        <div role="alertdialog" aria-label="Confirm delete" className="space-y-3 rounded-lg border border-danger/40 p-4 text-sm">
          <p>Delete {product.name}? It disappears from the shop. Past orders keep their details, and the code {product.code} can be used again.</p>
          <div className="flex gap-3">
            <Button variant="danger" size="sm" isLoading={busy} onClick={() => run(async () => { await deleteProduct(product.id); router.push("/admin/products"); router.refresh(); })}>Yes, delete</Button>
            <Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirmingDelete(false)}>Keep it</Button>
          </div>
        </div>
      )}
    </div>
  );
}
