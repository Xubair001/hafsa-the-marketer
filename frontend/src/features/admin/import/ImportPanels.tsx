"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { ApiRequestError } from "@/lib/api-browser";

import { importPhotos, importProducts, type ImportResult, type PhotoMatchResult } from "../api/admin-requests";

const CARD = "rounded-xl border border-line bg-canvas p-5 shadow-[0_1px_2px_rgb(43_38_34/0.04)]";

function messageFor(error: unknown): string {
  return error instanceof ApiRequestError ? error.message : "Something went wrong. Please try again.";
}

export function ProductFileImport() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportResult>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function run(event: FormEvent, dryRun: boolean) {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    setError(undefined);
    try {
      const outcome = await importProducts(file, dryRun);
      setResult(outcome);
      if (outcome.saved) router.refresh();
    } catch (caught) {
      setResult(undefined);
      setError(messageFor(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={`${CARD} space-y-4`} aria-label="Import products from a file" onSubmit={(event) => run(event, false)}>
      <h2 className="text-xl">1. Products, prices and stock</h2>
      <p className="text-sm text-muted">
        One row for each size of each product. {/* A file download from the API, not a page: a plain link is right. */}
        <a href="/api/v1/admin/products/import/template/" download className="border-b border-accent text-ink">Download the template</a>,
        fill it in your spreadsheet, save it as CSV, then check it here. Stock is the number you have on the shelf now.
        New products arrive as drafts so nothing half-finished appears in the shop.
      </p>
      <div>
        <label htmlFor="products-file" className="mb-1 block text-xs font-medium uppercase tracking-[0.18em]">CSV file</label>
        <input id="products-file" type="file" accept=".csv,text/csv" onChange={(event) => { setFile(event.target.files?.[0] ?? null); setResult(undefined); }} className="block text-sm" />
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="outline" disabled={!file || busy} onClick={(event) => run(event, true)}>Check the file</Button>
        <Button type="submit" disabled={!file || busy} isLoading={busy}>Import</Button>
      </div>

      {result && result.errors.length > 0 && (
        <div role="alert" className="space-y-2 rounded-lg border border-danger/40 p-4 text-sm">
          <p className="font-medium text-danger">Nothing was saved. Fix these rows and try again:</p>
          <ul className="list-disc space-y-1 pl-5">
            {result.errors.slice(0, 50).map((item, index) => (
              <li key={`${item.row}-${index}`}>Row {item.row}: {item.message}</li>
            ))}
          </ul>
          {result.errors.length > 50 && <p className="text-muted">...and {result.errors.length - 50} more.</p>}
        </div>
      )}
      {result && result.errors.length === 0 && result.dry_run && (
        <p role="status" className="text-sm text-success">
          The file looks good: {result.products} products ({result.new_products} new) and {result.sizes} sizes. Press Import to save it.
        </p>
      )}
      {result?.saved && (
        <p role="status" className="text-sm text-success">
          Imported. {result.products_created} products added, {result.products_updated} updated, {result.sizes_created} sizes added, {result.sizes_updated} updated.
        </p>
      )}
    </form>
  );
}

export function PhotoImport() {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [result, setResult] = useState<PhotoMatchResult>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (files.length === 0) return;
    setBusy(true);
    setError(undefined);
    try {
      setResult(await importPhotos(files));
      router.refresh();
    } catch (caught) {
      setResult(undefined);
      setError(messageFor(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={`${CARD} space-y-4`} aria-label="Attach photos by product code" onSubmit={submit}>
      <h2 className="text-xl">2. Photos, matched by file name</h2>
      <p className="text-sm text-muted">
        Name each photo after its product code: <code>NP-885.jpg</code> for the first photo, <code>NP-885_2.jpg</code>, <code>NP-885_3.jpg</code> for more.
        Up to 100 photos at a time. Products must already exist (import them first).
      </p>
      <div>
        <label htmlFor="photos-files" className="mb-1 block text-xs font-medium uppercase tracking-[0.18em]">Photos</label>
        <input id="photos-files" type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={(event) => { setFiles([...(event.target.files ?? [])]); setResult(undefined); }} className="block text-sm" />
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Button type="submit" disabled={files.length === 0 || busy} isLoading={busy}>Attach photos</Button>
      {result && (
        <div role="status" className="space-y-1 text-sm">
          <p className="text-success">{result.attached} photos attached to {result.products} products.</p>
          {result.unmatched.length > 0 && <p className="text-danger">No product has the code in these names: {result.unmatched.join(", ")}</p>}
          {result.failed.length > 0 && <p className="text-danger">These were not usable photos: {result.failed.join(", ")}</p>}
        </div>
      )}
    </form>
  );
}
