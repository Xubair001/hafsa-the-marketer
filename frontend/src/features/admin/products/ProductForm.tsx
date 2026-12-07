"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { SelectField } from "@/components/ui/SelectField";
import { TextAreaField } from "@/components/ui/TextAreaField";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError } from "@/lib/api-browser";

import { createProduct, updateProduct, type ProductPayload } from "../api/admin-requests";
import type { AdminCategory, AdminProductDetail } from "../types";

type ProductFormProps = { categories: AdminCategory[]; product?: AdminProductDetail };

const STATUS_OPTIONS = [
  { value: "draft", label: "Draft (hidden from the shop)" },
  { value: "active", label: "Published (visible in the shop)" },
  { value: "archived", label: "Archived (hidden)" },
];

/** Creates a product (as a draft) or edits an existing one. */
export function ProductForm({ categories, product }: ProductFormProps) {
  const router = useRouter();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const isEditing = Boolean(product);

  const categoryOptions = categories.map((category) => ({
    value: category.id,
    label: category.parent_name ? `${category.parent_name} > ${category.name}` : category.name,
  }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const payload: ProductPayload = {
      code: text("code"),
      name: text("name"),
      category: Number(form.get("category")),
      description: text("description"),
      fabric: text("fabric"),
      care_instructions: text("care_instructions"),
      size_chart: text("size_chart"),
      status: isEditing ? text("status") : "draft",
      is_featured: form.get("is_featured") === "on",
      seo_title: text("seo_title"),
      seo_description: text("seo_description"),
    };
    const slug = text("slug");
    if (slug) payload.slug = slug;

    setIsSaving(true);
    setFormError(undefined);
    setFieldErrors({});
    setSaved(false);
    try {
      if (product) {
        await updateProduct(product.id, payload);
        setSaved(true);
        router.refresh();
      } else {
        const created = await createProduct(payload);
        router.push(`/admin/products/${created.id}`);
      }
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

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6" aria-label="Product details">
      {formError && <p role="alert" className="border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">{formError}</p>}
      {saved && <p role="status" className="border border-success/40 bg-success/5 px-4 py-3 text-sm text-success">Saved.</p>}

      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Product code" name="code" required defaultValue={product?.code} error={error("code")} hint="Your own code, e.g. NP-885. Must be unique." />
        <TextField label="Name" name="name" required defaultValue={product?.name} error={error("name")} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField label="Category" name="category" required defaultValue={product?.category ?? ""} options={categoryOptions} placeholder="Choose a category" error={error("category")} />
        {isEditing ? (
          <SelectField label="Visibility" name="status" defaultValue={product?.status} options={STATUS_OPTIONS} error={error("status")} />
        ) : (
          <p className="self-end pb-3 text-sm text-muted">New products start as drafts. Add sizes and photos, then publish.</p>
        )}
      </div>
      <TextAreaField label="Description" name="description" defaultValue={product?.description} error={error("description")} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Fabric" name="fabric" defaultValue={product?.fabric} error={error("fabric")} />
        <TextField label="Web address ending (optional)" name="slug" defaultValue={product?.slug} error={error("slug")} hint="Lower-case letters, numbers and dashes. Created from the code if left empty." />
      </div>
      <TextAreaField label="Care guide" name="care_instructions" rows={3} defaultValue={product?.care_instructions} error={error("care_instructions")} />
      <TextAreaField
        label="Size chart (optional)"
        name="size_chart"
        rows={5}
        defaultValue={product?.size_chart}
        error={error("size_chart")}
        hint="One row per line, columns separated by commas, header first. Example: Size,Bust (in),Length (in) then S,34,40 on the next line."
      />

      <fieldset className="space-y-4 border border-line p-4">
        <legend className="px-2 text-xs font-medium uppercase tracking-[0.18em]">Search engines (optional)</legend>
        <TextField label="Page title" name="seo_title" maxLength={70} defaultValue={product?.seo_title} error={error("seo_title")} />
        <TextField label="Page description" name="seo_description" maxLength={160} defaultValue={product?.seo_description} error={error("seo_description")} />
      </fieldset>

      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="is_featured" defaultChecked={product?.is_featured} className="h-4 w-4 accent-ink" />
        Show in &ldquo;Trendsetters&rdquo; on the home page
      </label>

      <Button type="submit" isLoading={isSaving}>{isSaving ? "Saving..." : isEditing ? "Save changes" : "Create product"}</Button>
    </form>
  );
}
