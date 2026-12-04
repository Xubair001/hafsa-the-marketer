/**
 * Measurement for Google Analytics 4 and the Meta (Facebook) pixel. Both are optional: with no
 * IDs set in the environment nothing is loaded and every call here does nothing.
 */

export const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? "";
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "";
export const ANALYTICS_ENABLED = Boolean(GA_ID || META_PIXEL_ID);

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

export type TrackedItem = { id: string; name: string; price: number; quantity: number };

function send(ga: [string, Record<string, unknown>], meta: [string, Record<string, unknown>]) {
  if (typeof window === "undefined") return;
  window.gtag?.("event", ga[0], ga[1]);
  window.fbq?.("track", meta[0], meta[1]);
}

/** Prices are passed in rupees (not paisa), as the analytics tools expect. */
const rupees = (minor: number) => Math.round(minor) / 100;

export function trackViewItem(item: { id: string; name: string; priceMinor: number }) {
  const value = rupees(item.priceMinor);
  send(
    ["view_item", { currency: "PKR", value, items: [{ item_id: item.id, item_name: item.name, price: value }] }],
    ["ViewContent", { content_ids: [item.id], content_name: item.name, content_type: "product", currency: "PKR", value }],
  );
}

export function trackAddToCart(item: { id: string; name: string; priceMinor: number; quantity: number }) {
  const value = rupees(item.priceMinor) * item.quantity;
  send(
    [
      "add_to_cart",
      { currency: "PKR", value, items: [{ item_id: item.id, item_name: item.name, price: rupees(item.priceMinor), quantity: item.quantity }] },
    ],
    ["AddToCart", { content_ids: [item.id], content_name: item.name, content_type: "product", currency: "PKR", value }],
  );
}

export function trackPurchase(order: { number: string; totalMinor: number; items: TrackedItem[] }) {
  const value = rupees(order.totalMinor);
  send(
    ["purchase", { transaction_id: order.number, currency: "PKR", value, items: order.items.map((i) => ({ item_id: i.id, item_name: i.name, price: i.price, quantity: i.quantity })) }],
    ["Purchase", { content_ids: order.items.map((i) => i.id), content_type: "product", currency: "PKR", value, num_items: order.items.length }],
  );
}
