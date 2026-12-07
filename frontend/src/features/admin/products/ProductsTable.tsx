"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/Button";
import { formatPrice } from "@/lib/format-price";
import { ApiRequestError } from "@/lib/api-browser";

import { useCanWrite } from "@/components/admin/RoleGate";
import { bulkProducts, type BulkAction, type BulkResult } from "../api/admin-requests";
import type { AdminCategory, AdminProductListItem } from "../types";
import { BulkResultNote } from "./BulkResultNote";

const FIELD = "rounded-lg border border-line bg-canvas px-2 py-1.5 text-sm outline-none focus:border-ink";

type ProductsTableProps = { products: AdminProductListItem[]; categories: AdminCategory[] };

/** The product list with tick-boxes. Ticking some reveals the actions an owner needs: publish or hide,
 *  run a sale, change prices, move to another category, or delete. */
export function ProductsTable({ products, categories }: ProductsTableProps) {
  const router = useRouter();
  const canWrite = useCanWrite();
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [percent, setPercent] = useState("");
  const [priceChange, setPriceChange] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<{ data: BulkResult; verb: string }>();

  const ids = [...selected];
  const allSelected = products.length > 0 && selected.size === products.length;

  function toggle(id: number) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function run(action: BulkAction, verb: string, extra: { category?: number; percent?: number } = {}) {
    setBusy(true);
    setError(undefined);
    setResult(undefined);
    try {
      const data = await bulkProducts({ ids, action, ...extra });
      setResult({ data, verb });
      setSelected(new Set());
      setConfirmingDelete(false);
      setPercent("");
      setPriceChange("");
      setCategoryId("");
      router.refresh();
    } catch (caught) {
      const details = caught instanceof ApiRequestError ? Object.values(caught.fieldErrors).flat()[0] : undefined;
      setError(details ?? (caught instanceof ApiRequestError ? caught.message : "Something went wrong. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  const categoryOptions = categories.map((category) => ({
    value: category.id,
    label: category.parent_name ? `${category.parent_name} > ${category.name}` : category.name,
  }));

  return (
    <div className="space-y-4">
      {result && <BulkResultNote result={result.data} verb={result.verb} />}

      {selected.size > 0 && (
        <fieldset className="space-y-4 rounded-xl border border-ink bg-canvas p-4" aria-label="Actions for the selected products">
          <legend className="px-2 text-sm font-medium">{selected.size} selected</legend>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={busy} onClick={() => run("publish", "Published")}>Publish</Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => run("hide", "Hidden")}>Hide from shop</Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => run("feature", "Featured")}>Feature</Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => run("unfeature", "Un-featured")}>Un-feature</Button>
            </div>

            <div className="flex items-end gap-2">
              <label className="text-xs text-muted">Sale % off
                <input value={percent} onChange={(event) => setPercent(event.target.value)} inputMode="numeric" aria-label="Sale percent off" placeholder="20" className={`${FIELD} mt-1 block w-20`} />
              </label>
              <Button size="sm" disabled={busy || !percent} onClick={() => run("start_sale", "Sale started", { percent: Number(percent) })}>Start sale</Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => run("end_sale", "Sale ended")}>End sale</Button>
            </div>

            <div className="flex items-end gap-2">
              <label className="text-xs text-muted">Change prices by %
                <input value={priceChange} onChange={(event) => setPriceChange(event.target.value)} inputMode="numeric" aria-label="Price change percent" placeholder="+10 or -5" className={`${FIELD} mt-1 block w-24`} />
              </label>
              <Button size="sm" variant="outline" disabled={busy || !priceChange} onClick={() => run("change_price", "Prices changed", { percent: Number(priceChange) })}>Change prices</Button>
            </div>

            <div className="flex items-end gap-2">
              <label className="text-xs text-muted">Move to
                <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)} aria-label="Move to category" className={`${FIELD} mt-1 block`}>
                  <option value="">Choose category</option>
                  {categoryOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
              <Button size="sm" variant="outline" disabled={busy || !categoryId} onClick={() => run("move", "Moved", { category: Number(categoryId) })}>Move</Button>
            </div>

            <Button size="sm" variant="danger" disabled={busy} onClick={() => setConfirmingDelete(true)}>Delete</Button>
          </div>

          {confirmingDelete && (
            <div role="alertdialog" aria-label="Confirm delete" className="space-y-3 rounded-lg border border-danger/40 p-4 text-sm">
              <p>Delete {selected.size} {selected.size === 1 ? "product" : "products"}? They disappear from the shop. Past orders keep their details.</p>
              <div className="flex gap-3">
                <Button variant="danger" size="sm" isLoading={busy} onClick={() => run("delete", "Deleted")}>Yes, delete</Button>
                <Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirmingDelete(false)}>Keep them</Button>
              </div>
            </div>
          )}
        </fieldset>
      )}

      <div className="overflow-x-auto rounded-xl border border-line bg-canvas">
        <table className="w-full min-w-[46rem] text-left text-sm">
          <thead className="border-b border-line bg-surface/60 text-xs uppercase tracking-[0.15em] text-muted">
            <tr>
              <th className="w-10 px-4 py-3">
                <input type="checkbox" aria-label="Select all products on this page" disabled={!canWrite} checked={allSelected} onChange={() => setSelected(allSelected ? new Set() : new Set(products.map((product) => product.id)))} className="h-4 w-4 accent-ink" />
              </th>
              <th className="px-4 py-3 font-medium">Product</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">From</th>
              <th className="px-4 py-3 text-right font-medium">In stock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {products.map((product) => (
              <tr key={product.id} className={selected.has(product.id) ? "bg-accent/10" : "hover:bg-surface/40"}>
                <td className="px-4 py-3">
                  <input type="checkbox" aria-label={`Select ${product.name}`} disabled={!canWrite} checked={selected.has(product.id)} onChange={() => toggle(product.id)} className="h-4 w-4 accent-ink" />
                </td>
                <td className="px-4 py-3">
                  <Link href={`/admin/products/${product.id}`} className="flex items-center gap-3">
                    <span className="relative block h-14 w-11 shrink-0 bg-surface">
                      {product.cover_image && <Image src={product.cover_image} alt="" fill sizes="44px" className="object-cover" />}
                    </span>
                    <span>
                      <span className="block font-medium hover:text-accent-strong">{product.name}</span>
                      <span className="text-xs text-muted">{product.code}{product.is_featured && " · Trendsetter"}</span>
                    </span>
                  </Link>
                </td>
                <td className="px-4 py-3">{product.category_name}</td>
                <td className="px-4 py-3">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge value={product.status} label={product.status === "active" ? "Published" : undefined} />
                    {product.on_sale && <span className="rounded-full bg-danger/10 px-2.5 py-0.5 text-xs font-medium text-danger">On sale</span>}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">{product.starting_price_minor === null ? "—" : formatPrice(product.starting_price_minor)}</td>
                <td className={`px-4 py-3 text-right ${product.available_units === 0 ? "text-danger" : ""}`}>
                  {product.variant_count === 0 ? "No sizes" : product.available_units === 0 ? "Sold out" : `${product.available_units} units`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
