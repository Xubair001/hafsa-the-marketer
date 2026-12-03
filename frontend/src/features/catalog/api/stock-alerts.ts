import { apiPost } from "@/lib/api-browser";

/** Ask to be emailed when a sold-out size is back. */
export const requestStockAlert = (variantId: number, email: string) =>
  apiPost<{ message: string }>("/stock-alerts/", { variant_id: variantId, email });
