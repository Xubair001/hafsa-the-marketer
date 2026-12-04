"use client";

import { useEffect } from "react";

import { trackViewItem } from "@/lib/analytics";

export function TrackView({ id, name, priceMinor }: { id: string; name: string; priceMinor: number }) {
  useEffect(() => {
    trackViewItem({ id, name, priceMinor });
  }, [id, name, priceMinor]);
  return null;
}
