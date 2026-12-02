/** Lets any part of the page tell the header bag icon that the bag changed. */
const CART_CHANGED_EVENT = "hafsa:cart-changed";

export function announceCartChange(itemCount: number): void {
  window.dispatchEvent(new CustomEvent<number>(CART_CHANGED_EVENT, { detail: itemCount }));
}

export function onCartChange(listener: (itemCount: number) => void): () => void {
  const handler = (event: Event) => listener((event as CustomEvent<number>).detail);
  window.addEventListener(CART_CHANGED_EVENT, handler);
  return () => window.removeEventListener(CART_CHANGED_EVENT, handler);
}
