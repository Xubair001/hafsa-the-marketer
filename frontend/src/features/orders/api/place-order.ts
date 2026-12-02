import { apiPost } from "@/lib/api-browser";
import { announceCartChange } from "@/features/cart/cart-events";

import type { CheckoutInput, OrderDetail } from "../types";

/** Places the order. The bag is emptied by the server, so the header badge is reset too. */
export async function placeOrder(input: CheckoutInput): Promise<OrderDetail> {
  const order = await apiPost<OrderDetail>("/orders/", input);
  announceCartChange(0);
  return order;
}
