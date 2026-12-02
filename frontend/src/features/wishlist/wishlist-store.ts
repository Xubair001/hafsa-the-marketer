"use client";

import { useEffect, useSyncExternalStore } from "react";

import { apiDelete, apiGet, apiPost } from "@/lib/api-browser";

/**
 * One shared, tiny store for "which products are saved", so every heart button, the header badge
 * and the wishlist page agree. It loads once per visit, and updates instantly when a heart is tapped.
 */
type Snapshot = { ids: ReadonlySet<string>; isReady: boolean };

const EMPTY: Snapshot = { ids: new Set(), isReady: false };
let snapshot: Snapshot = EMPTY;
let isLoading = false;
const listeners = new Set<() => void>();

function publish(next: Snapshot) {
  snapshot = next;
  for (const listener of listeners) listener();
}

type IdsResponse = { ids: string[] };

async function load() {
  if (isLoading) return;
  isLoading = true;
  try {
    const { ids } = await apiGet<IdsResponse>("/wishlist/ids/");
    publish({ ids: new Set(ids), isReady: true });
  } catch {
    publish({ ids: snapshot.ids, isReady: true }); // hearts still work; they just start empty
  } finally {
    isLoading = false;
  }
}

/** Forget what we knew and fetch again. Call after signing in or out (the wishlist changes owner). */
export function resetWishlist() {
  snapshot = EMPTY;
  void load();
}

/** Saves or removes a product. The heart changes immediately and is put back if the server refuses. */
export async function toggleWishlist(productId: string): Promise<void> {
  const wasSaved = snapshot.ids.has(productId);
  const optimistic = new Set(snapshot.ids);
  if (wasSaved) optimistic.delete(productId);
  else optimistic.add(productId);
  publish({ ids: optimistic, isReady: true });

  try {
    const response = wasSaved
      ? await apiDelete<IdsResponse>(`/wishlist/items/${productId}/`)
      : await apiPost<IdsResponse>("/wishlist/items/", { product: productId });
    publish({ ids: new Set(response.ids), isReady: true });
  } catch (error) {
    const reverted = new Set(snapshot.ids);
    if (wasSaved) reverted.add(productId);
    else reverted.delete(productId);
    publish({ ids: reverted, isReady: true });
    throw error;
  }
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useWishlist(): Snapshot {
  const current = useSyncExternalStore(subscribe, () => snapshot, () => EMPTY);
  useEffect(() => {
    if (!snapshot.isReady) void load();
  }, []);
  return current;
}
