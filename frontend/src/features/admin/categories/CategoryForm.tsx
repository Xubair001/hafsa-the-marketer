"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { SelectField } from "@/components/ui/SelectField";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError } from "@/lib/api-browser";

import { deleteCategory, saveCategory } from "../api/admin-requests";
import type { AdminCategory } from "../types";

type CategoryFormProps = { categories: AdminCategory[]; category?: AdminCategory };

export function CategoryForm({ categories, category }: CategoryFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // A category cannot be placed inside itself.
  const parentOptions = categories
    .filter((candidate) => candidate.id !== category?.id)
    .map((candidate) => ({ value: candidate.id, label: candidate.name }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("image");
    setIsSaving(true);
    setFormError(undefined);
    setFieldErrors({});
    setSaved(false);
    try {
      await saveCategory(category?.id ?? null, {
        name: String(form.get("name") ?? "").trim(),
        slug: String(form.get("slug") ?? "").trim(),
        parent: String(form.get("parent") ?? ""),
        description: String(form.get("description") ?? "").trim(),
        sort_order: String(form.get("sort_order") ?? ""),
        is_active: form.get("is_active") === "on",
        image: file instanceof File && file.size > 0 ? file : null,
      });
      setSaved(true);
      if (!category) formRef.current?.reset();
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

  const error = (name: string) => fieldErrors[name]?.[0];

  async function handleDelete() {
    if (!category || !window.confirm(`Delete ${category.name}? This cannot be undone.`)) return;
    setIsSaving(true);
    setFormError(undefined);
    try {
      await deleteCategory(category.id);
      router.refresh();
    } catch (caught) {
      setFormError(caught instanceof ApiRequestError ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4" aria-label={category ? `Edit ${category.name}` : "Add a category"}>
      {formError && <p role="alert" className="border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">{formError}</p>}
      {saved && <p role="status" className="text-sm text-success">Saved.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Name" name="name" required defaultValue={category?.name} error={error("name")} />
        <SelectField label="Inside (optional)" name="parent" defaultValue={category?.parent ?? ""} options={parentOptions} placeholder="Top level" error={error("parent")} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="Web address ending" name="slug" defaultValue={category?.slug} error={error("slug")} hint="Made from the name if empty." />
        <TextField label="Display order" name="sort_order" type="number" min={0} defaultValue={category?.sort_order ?? 0} error={error("sort_order")} />
        <div className="space-y-1.5">
          <label htmlFor={`image-${category?.id ?? "new"}`} className="block text-xs font-medium uppercase tracking-[0.18em]">Photo</label>
          <input id={`image-${category?.id ?? "new"}`} name="image" type="file" accept="image/jpeg,image/png,image/webp" className="block text-sm" />
          {error("image") && <p role="alert" className="text-sm text-danger">{error("image")}</p>}
        </div>
      </div>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="is_active" defaultChecked={category?.is_active ?? true} className="h-4 w-4 accent-ink" />
        Visible in the shop
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" isLoading={isSaving}>{isSaving ? "Saving..." : category ? "Save changes" : "Add category"}</Button>
        {category && <Button type="button" variant="danger" disabled={isSaving} onClick={handleDelete}>Delete category</Button>}
      </div>
    </form>
  );
}
