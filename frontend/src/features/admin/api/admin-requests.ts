import {
  apiDelete,
  apiPatch,
  apiPost,
  apiRequest,
  apiUpload,
  ensureCsrfHeaders,
  throwIfFailed,
} from "@/lib/api-browser";

import type { AdminBanner, AdminCategory, AdminPageContent, AdminCoupon, AdminProductDetail, AdminShippingRule } from "../types";

export type ProductPayload = {
  code: string;
  name: string;
  category: number;
  slug?: string;
  description: string;
  fabric: string;
  care_instructions: string;
  size_chart: string;
  status: string;
  is_featured: boolean;
  seo_title: string;
  seo_description: string;
};

export type VariantPayload = {
  sku: string;
  size: string;
  price_minor: number;
  compare_at_price_minor: number | null;
  is_active: boolean;
};

export const createProduct = (payload: ProductPayload) =>
  apiPost<AdminProductDetail>("/admin/products/", payload);

export const updateProduct = (id: number, payload: Partial<ProductPayload>) =>
  apiPatch<AdminProductDetail>(`/admin/products/${id}/`, payload);

export const addVariant = (productId: number, payload: VariantPayload) =>
  apiPost<AdminProductDetail>(`/admin/products/${productId}/variants/`, payload);

export const updateVariant = (variantId: number, payload: Partial<VariantPayload>) =>
  apiPatch<AdminProductDetail>(`/admin/variants/${variantId}/`, payload);

export const adjustStock = (
  variantId: number,
  payload: { action: "add" | "remove"; quantity: number; reason?: string; note?: string },
) => apiPost<{ on_hand: number; reserved: number; available: number }>(`/admin/variants/${variantId}/stock/`, payload);

export function uploadProductImage(productId: number, file: File, altText: string) {
  const form = new FormData();
  form.append("image", file);
  if (altText) form.append("alt_text", altText);
  return apiUpload<AdminProductDetail>(`/admin/products/${productId}/images/`, form);
}

export const reorderImages = (productId: number, imageIds: number[]) =>
  apiPost<AdminProductDetail>(`/admin/products/${productId}/images/order/`, { image_ids: imageIds });

export const updateImageAlt = (imageId: number, altText: string) =>
  apiPatch<AdminProductDetail>(`/admin/images/${imageId}/`, { alt_text: altText });

export const deleteImage = (imageId: number) => apiDelete<AdminProductDetail>(`/admin/images/${imageId}/`);

export function saveCategory(id: number | null, values: Record<string, string | boolean | File | null>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (value === null || value === "") continue;
    form.append(key, value instanceof File ? value : String(value));
  }
  return id === null
    ? apiUpload<AdminCategory>("/admin/categories/", form)
    : apiUploadPatch<AdminCategory>(`/admin/categories/${id}/`, form);
}

export async function apiUploadPatch<T>(path: string, form: FormData): Promise<T> {
  const response = await fetch(`/api/v1${path}`, {
    method: "PATCH",
    credentials: "same-origin",
    headers: { Accept: "application/json", ...(await ensureCsrfHeaders()) },
    body: form,
  });
  await throwIfFailed(response);
  return (await response.json()) as T;
}

export type CouponPayload = {
  code: string;
  description: string;
  kind: "percent" | "fixed";
  value: number;
  min_subtotal_minor: number;
  max_discount_minor: number | null;
  starts_at: string | null;
  ends_at: string | null;
  usage_limit: number | null;
  is_active: boolean;
};

export const createCoupon = (payload: CouponPayload) => apiPost<AdminCoupon>("/admin/coupons/", payload);

export const updateCoupon = (id: number, payload: Partial<CouponPayload>) =>
  apiPatch<AdminCoupon>(`/admin/coupons/${id}/`, payload);

export type ShippingRulePayload = {
  name: string;
  country_code: string;
  fee_minor: number;
  free_over_minor: number | null;
  is_active: boolean;
};

export const createShippingRule = (payload: ShippingRulePayload) =>
  apiPost<AdminShippingRule>("/admin/shipping-rules/", payload);

export const updateShippingRule = (id: number, payload: Partial<ShippingRulePayload>) =>
  apiPatch<AdminShippingRule>(`/admin/shipping-rules/${id}/`, payload);

export const deleteShippingRule = (id: number) => apiDelete<void>(`/admin/shipping-rules/${id}/`);

export type BulkAction =
  | "publish"
  | "hide"
  | "delete"
  | "move"
  | "feature"
  | "unfeature"
  | "start_sale"
  | "end_sale"
  | "change_price";

export type BulkResult = { changed: number; unchanged: number; skipped: { id: number; name: string; reason: string }[] };

export const bulkProducts = (payload: { ids: number[]; action: BulkAction; category?: number; percent?: number }) =>
  apiPost<BulkResult>("/admin/products/bulk/", payload);

export const duplicateProduct = (id: number) => apiPost<AdminProductDetail>(`/admin/products/${id}/duplicate/`);

export const deleteProduct = (id: number) => apiDelete<void>(`/admin/products/${id}/`);

export const deleteCategory = (id: number) => apiDelete<void>(`/admin/categories/${id}/`);

export type DeliveryDetailsPayload = {
  recipient_name: string;
  phone_number: string;
  line_1: string;
  line_2: string;
  city: string;
  state_or_province: string;
  postal_code: string;
};

export const updateDeliveryDetails = (orderId: number, payload: DeliveryDetailsPayload) =>
  apiPatch<unknown>(`/admin/orders/${orderId}/details/`, payload);

export const addTeamMember = (payload: { email: string; full_name: string; role: string; password: string }) =>
  apiPost<unknown>("/admin/team/", payload);

export const updateTeamMember = (id: number, payload: { role?: string; is_active?: boolean }) =>
  apiPatch<unknown>(`/admin/team/${id}/`, payload);

export function saveBanner(id: number | null, values: Record<string, string | boolean | File | null>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (value === null) continue;
    form.append(key, value instanceof File ? value : String(value));
  }
  return id === null
    ? apiUpload<AdminBanner>("/admin/banners/", form)
    : apiUploadPatch<AdminBanner>(`/admin/banners/${id}/`, form);
}

export const deleteBanner = (id: number) => apiDelete<void>(`/admin/banners/${id}/`);

export const savePageContent = (slug: string, payload: { title: string; description: string; body: string }) =>
  apiRequest<AdminPageContent>("PUT", `/admin/site-pages/${slug}/`, payload);

export const revertPageContent = (slug: string) => apiDelete<void>(`/admin/site-pages/${slug}/`);

export type ImportResult = {
  dry_run: boolean;
  saved: boolean;
  products: number;
  sizes: number;
  new_products: number;
  errors: { row: number; message: string }[];
  products_created?: number;
  products_updated?: number;
  sizes_created?: number;
  sizes_updated?: number;
};

export function importProducts(file: File, dryRun: boolean) {
  const form = new FormData();
  form.append("file", file);
  form.append("dry_run", String(dryRun));
  return apiUpload<ImportResult>("/admin/products/import/", form);
}

export type PhotoMatchResult = { attached: number; products: number; unmatched: string[]; failed: string[] };

export function importPhotos(files: File[]) {
  const form = new FormData();
  for (const file of files) form.append("images", file);
  return apiUpload<PhotoMatchResult>("/admin/products/import/photos/", form);
}

export const addRedirect = (payload: { from_path: string; to_path: string; is_permanent: boolean }) =>
  apiPost<unknown>("/admin/redirects/", payload);

export const deleteRedirect = (id: number) => apiDelete<void>(`/admin/redirects/${id}/`);
