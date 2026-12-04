"use client";

import { useEffect } from "react";

import { trackPurchase, type TrackedItem } from "@/lib/analytics";

/** Reports a finished order once. Reloading the confirmation page does not count it twice. */
export function TrackPurchase({ number, totalMinor, items, createdAt }: { number: string; totalMinor: number; items: TrackedItem[]; createdAt: string }) {
  useEffect(() => {
    // Only a brand-new order counts: opening an old confirmation later must not report a sale again.
    if (Date.now() - new Date(createdAt).getTime() > 30 * 60 * 1000) return;
    const key = `tracked:${number}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    trackPurchase({ number, totalMinor, items });
    // The order never changes on this page, so reporting once on arrival is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
