"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { SelectField } from "@/components/ui/SelectField";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError } from "@/lib/api-browser";

import { deleteBanner, saveBanner } from "../api/admin-requests";
import type { AdminBanner } from "../types";

const PLACEMENTS = [
  { value: "hero", label: "Opening banner (top of the home page)" },
  { value: "promo", label: "Offer strip (middle of the home page)" },
];

export function BannerForm({ banner }: { banner?: AdminBanner }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const file = form.get("image");
    setIsSaving(true);
    setFormError(undefined);
    setFieldErrors({});
    setSaved(false);
    try {
      await saveBanner(banner?.id ?? null, {
        placement: text("placement") || "hero",
        eyebrow: text("eyebrow"),
        heading: text("heading"),
        text: text("text"),
        button_label: text("button_label"),
        button_url: text("button_url"),
        sort_order: text("sort_order") || "0",
        is_active: form.get("is_active") === "on",
        remove_image: form.get("remove_image") === "on",
        image: file instanceof File && file.size > 0 ? file : null,
      });
      setSaved(true);
      if (!banner) formRef.current?.reset();
      router.refresh();
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setFieldErrors(error.fieldErrors);
        if (Object.keys(error.fieldErrors).length === 0) setFormError(error.message);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!banner || !window.confirm("Remove this banner?")) return;
    setIsSaving(true);
    try {
      await deleteBanner(banner.id);
      router.refresh();
    } catch (error) {
      setFormError(error instanceof ApiRequestError ? error.message : "Something went wrong. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  const error = (name: string) => fieldErrors[name]?.[0];
  const id = banner?.id ?? "new";
  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4" aria-label={banner ? `Edit ${banner.heading}` : "Add a banner"}>
      {formError && <p role="alert" className="text-sm text-danger">{formError}</p>}
      {saved && <p role="status" className="text-sm text-success">Saved. The home page updates within a minute.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Where it shows" name="placement" defaultValue={banner?.placement ?? "hero"} options={PLACEMENTS} error={error("placement")} />
        <TextField label="Small line above (optional)" name="eyebrow" defaultValue={banner?.eyebrow} error={error("eyebrow")} />
        <TextField label="Headline" name="heading" required defaultValue={banner?.heading} error={error("heading")} />
        <TextField label="Supporting line (optional)" name="text" defaultValue={banner?.text} error={error("text")} />
        <TextField label="Button label (optional)" name="button_label" defaultValue={banner?.button_label} error={error("button_label")} />
        <TextField label="Button link" name="button_url" defaultValue={banner?.button_url} placeholder="/collections/all" error={error("button_url")} hint="A page on this site such as /collections/lehnga, or a full https:// link." />
        <TextField label="Display order" name="sort_order" type="number" min={0} defaultValue={banner?.sort_order ?? 0} error={error("sort_order")} hint="The lowest number shows first." />
        <div className="space-y-1.5">
          <label htmlFor={`banner-image-${id}`} className="block text-xs font-medium uppercase tracking-[0.18em]">Background photo (optional)</label>
          <input id={`banner-image-${id}`} name="image" type="file" accept="image/jpeg,image/png,image/webp" className="block text-sm" />
          {error("image") && <p role="alert" className="text-sm text-danger">{error("image")}</p>}
          {banner?.image && (
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="remove_image" className="h-4 w-4 accent-ink" /> Remove the current photo</label>
          )}
        </div>
      </div>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="is_active" defaultChecked={banner?.is_active ?? true} className="h-4 w-4 accent-ink" />
        Show on the website
      </label>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" isLoading={isSaving}>{banner ? "Save banner" : "Add banner"}</Button>
        {banner && <Button type="button" variant="danger" disabled={isSaving} onClick={handleDelete}>Remove</Button>}
      </div>
    </form>
  );
}
