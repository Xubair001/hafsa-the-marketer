"use client";

import { useEffect, useState } from "react";

import { fetchCart } from "../api/cart-requests";
import { onCartChange } from "../cart-events";

/** Small badge on the bag icon. Loads after the page, so the header itself stays cacheable. */
export function CartCount() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let isActive = true;
    fetchCart()
      .then((cart) => isActive && setCount(cart.item_count))
      .catch(() => undefined); // The badge is a nicety; a failure should never break the page.
    const stopListening = onCartChange((itemCount) => isActive && setCount(itemCount));
    return () => {
      isActive = false;
      stopListening();
    };
  }, []);

  if (count === 0) return null;
  return (
    <span
      aria-label={`${count} items in bag`}
      className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 text-[0.6rem] font-medium text-canvas"
    >
      {count}
    </span>
  );
}
