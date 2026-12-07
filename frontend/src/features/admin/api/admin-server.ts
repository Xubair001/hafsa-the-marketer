import { notFound } from "next/navigation";

import { fetchAsVisitor } from "@/lib/api-visitor";

import type {
  AdminAuditEntry,
  AdminRedirect,
  AdminBanner,
  AdminEditablePage,
  AdminPageContent,
  AdminCategory,
  AdminTeamMember,
  AdminCoupon,
  AdminCustomer,
  AdminStockRow,
  AdminExchange,
  AdminStockDemand,
  AdminShippingRule,
  AdminMessage,
  AdminReview,
  AdminOrderDetail,
  AdminOrderListItem,
  AdminProductDetail,
  AdminProductListItem,
  DashboardSummary,
  Paginated,
} from "../types";

type Query = Record<string, string | number | undefined>;

function withQuery(path: string, query: Query = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const suffix = params.toString();
  return suffix ? `${path}?${suffix}` : path;
}

/** Admin pages are only rendered after the layout confirmed staff access, so null means "missing". */
async function getOrNotFound<T>(path: string): Promise<T> {
  const data = await fetchAsVisitor<T>(path);
  if (data === null) notFound();
  return data;
}

export const getDashboard = () => getOrNotFound<DashboardSummary>("/admin/dashboard/");

export const getAdminOrders = (query: Query) =>
  getOrNotFound<Paginated<AdminOrderListItem>>(withQuery("/admin/orders/", query));

export const getAdminOrder = (id: string) => getOrNotFound<AdminOrderDetail>(`/admin/orders/${id}/`);

export const getAdminProducts = (query: Query) =>
  getOrNotFound<Paginated<AdminProductListItem>>(withQuery("/admin/products/", query));

export const getAdminProduct = (id: string) =>
  getOrNotFound<AdminProductDetail>(`/admin/products/${id}/`);

export const getAdminCategories = () => getOrNotFound<AdminCategory[]>("/admin/categories/");

export const getAdminMessages = (query: Query) =>
  getOrNotFound<Paginated<AdminMessage>>(withQuery("/admin/messages/", query));

export const getAdminReviews = (query: Query) =>
  getOrNotFound<Paginated<AdminReview>>(withQuery("/admin/reviews/", query));

export const getAdminCoupons = (query: Query) =>
  getOrNotFound<Paginated<AdminCoupon>>(withQuery("/admin/coupons/", query));

export const getAdminShippingRules = () => getOrNotFound<AdminShippingRule[]>("/admin/shipping-rules/");

export const getAdminExchanges = (query: Query) =>
  getOrNotFound<Paginated<AdminExchange>>(withQuery("/admin/exchanges/", query));

export const getAdminStockDemand = (query: Query) =>
  getOrNotFound<Paginated<AdminStockDemand>>(withQuery("/admin/stock-alerts/", query));

export const getAdminCustomers = (query: Query) =>
  getOrNotFound<Paginated<AdminCustomer>>(withQuery("/admin/customers/", query));

export const getAdminStock = (query: Query) =>
  getOrNotFound<Paginated<AdminStockRow>>(withQuery("/admin/inventory/", query));

export const getAdminTeam = () => getOrNotFound<AdminTeamMember[]>("/admin/team/");

export const getAdminAudit = (query: Query) =>
  getOrNotFound<Paginated<AdminAuditEntry>>(withQuery("/admin/audit/", query));

export const getAdminBanners = () => getOrNotFound<AdminBanner[]>("/admin/banners/");

export const getAdminEditablePages = () => getOrNotFound<AdminEditablePage[]>("/admin/site-pages/");

/** The owner's saved wording for a page, or null if they have not changed it yet. */
export async function getAdminPageContent(slug: string): Promise<AdminPageContent | null> {
  try {
    return await fetchAsVisitor<AdminPageContent>(`/admin/site-pages/${slug}/`);
  } catch (error) {
    if (error instanceof Error && error.message.includes("(404)")) return null; // not customised yet
    throw error;
  }
}

export const getAdminRedirects = (query: Query) =>
  getOrNotFound<Paginated<AdminRedirect>>(withQuery("/admin/redirects/", query));
