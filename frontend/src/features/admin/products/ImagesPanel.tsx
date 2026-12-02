"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { ApiRequestError } from "@/lib/api-browser";

import { deleteImage, reorderImages, updateImageAlt, uploadProductImage } from "../api/admin-requests";
import type { AdminImage, AdminProductDetail } from "../types";

function messageFrom(error: unknown): string {
  return error instanceof ApiRequestError ? error.message : "Something went wrong. Please try again.";
}

/** Upload, reorder (first photo is the cover), describe and remove product photos. */
export function ImagesPanel({ product }: { product: AdminProductDetail }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string>();
  const [error, setError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);

  async function run(action: () => Promise<unknown>) {
    setIsBusy(true);
    setError(undefined);
    try {
      await action();
      router.refresh();
    } catch (caught) {
      setError(messageFrom(caught));
    } finally {
      setIsBusy(false);
      setProgress(undefined);
    }
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const files = Array.from(fileInput.current?.files ?? []);
    if (files.length === 0) return setError("Choose one or more photos first.");
    await run(async () => {
      for (const [index, file] of files.entries()) {
        setProgress(`Uploading ${index + 1} of ${files.length}...`);
        await uploadProductImage(product.id, file, "");
      }
      if (fileInput.current) fileInput.current.value = "";
    });
  }

  function move(image: AdminImage, direction: -1 | 1) {
    const ids = product.images.map((item) => item.id);
    const from = ids.indexOf(image.id);
    const to = from + direction;
    if (to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    void run(() => reorderImages(product.id, ids));
  }

  const buttonClasses = "border border-line px-3 py-1.5 text-xs uppercase tracking-[0.12em] hover:border-ink disabled:opacity-40";

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">{error}</p>}

      <form onSubmit={handleUpload} className="flex flex-wrap items-end gap-4" aria-label="Upload photos">
        <div className="space-y-1.5">
          <label htmlFor="photo-files" className="block text-xs font-medium uppercase tracking-[0.18em]">Add photos</label>
          <input id="photo-files" ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" multiple className="block text-sm file:mr-4 file:border file:border-ink file:bg-canvas file:px-4 file:py-2 file:text-xs file:uppercase file:tracking-[0.15em]" />
          <p className="text-sm text-muted">JPEG, PNG or WebP, at least 400 px on the short side, up to 10 MB each.</p>
        </div>
        <Button type="submit" disabled={isBusy}>{progress ?? "Upload"}</Button>
      </form>

      {product.images.length === 0 ? (
        <p className="text-sm text-muted">No photos yet. Add at least one to be able to publish this product.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Product photos">
          {product.images.map((image, index) => (
            <li key={image.id} className="border border-line p-3">
              <div className="relative mb-3 aspect-[3/4] bg-surface">
                <Image src={image.image} alt={image.alt_text || `${product.name}, photo ${index + 1}`} fill sizes="(min-width: 1024px) 20vw, 50vw" className="object-cover" />
                {index === 0 && <span className="absolute left-2 top-2 bg-ink px-2 py-0.5 text-[0.65rem] uppercase tracking-[0.15em] text-canvas">Cover</span>}
              </div>
              <label className="mb-2 block text-xs uppercase tracking-[0.15em] text-muted" htmlFor={`alt-${image.id}`}>Description (for accessibility and search)</label>
              <input
                id={`alt-${image.id}`}
                defaultValue={image.alt_text}
                maxLength={200}
                onBlur={(event) => {
                  const value = event.currentTarget.value.trim();
                  if (value !== image.alt_text) void run(() => updateImageAlt(image.id, value));
                }}
                className="mb-3 w-full border border-line bg-canvas px-3 py-2 text-sm outline-none focus:border-ink"
              />
              <div className="flex flex-wrap gap-2">
                <button type="button" className={buttonClasses} disabled={isBusy || index === 0} onClick={() => move(image, -1)} aria-label={`Move photo ${index + 1} earlier`}>&larr; Earlier</button>
                <button type="button" className={buttonClasses} disabled={isBusy || index === product.images.length - 1} onClick={() => move(image, 1)} aria-label={`Move photo ${index + 1} later`}>Later &rarr;</button>
                <button type="button" className={`${buttonClasses} text-danger`} disabled={isBusy} onClick={() => run(() => deleteImage(image.id))} aria-label={`Remove photo ${index + 1}`}>Remove</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
