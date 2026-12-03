import { apiPost } from "@/lib/api-browser";

import type { OrderDetail } from "../types";

/** Finds an order from the number and email in the customer's confirmation message. */
export const lookupOrder = (orderNumber: string, email: string) =>
  apiPost<OrderDetail>("/orders/track/", { order_number: orderNumber, email });
