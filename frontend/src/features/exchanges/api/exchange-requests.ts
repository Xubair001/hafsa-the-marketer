import { apiPost } from "@/lib/api-browser";

import type { ExchangeRequest } from "../types";

export type ExchangeInput = {
  order: string;
  item_id: number;
  requested_size: string;
  reason: string;
  note: string;
  email: string;
};

export const requestExchange = (input: ExchangeInput) => apiPost<ExchangeRequest>("/exchanges/", input);
