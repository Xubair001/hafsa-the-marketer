import { ApiError, apiGet } from "@/lib/api-client";
import { fetchAsVisitor } from "@/lib/api-visitor";

import type { OrderDetail, OrderInvoice, OrderSummary } from "../types";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One order by its private link id, or null if it does not exist. Never cached. */
export async function getOrder(publicId: string): Promise<OrderDetail | null> {
  if (!UUID_PATTERN.test(publicId)) return null;
  try {
    return await apiGet<OrderDetail>(`/orders/${publicId}/`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export async function getMyOrders(): Promise<OrderSummary[]> {
  return (await fetchAsVisitor<OrderSummary[]>("/orders/")) ?? [];
}

/** The printable invoice for an order, or null if it does not exist. Never cached. */
export async function getOrderInvoice(publicId: string): Promise<OrderInvoice | null> {
  if (!UUID_PATTERN.test(publicId)) return null;
  try {
    return await apiGet<OrderInvoice>(`/orders/${publicId}/invoice/`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
