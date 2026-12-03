import { apiGet } from "@/lib/api-client";

import type { ExchangeOptions } from "../types";

/** What an order can exchange right now. Never cached: it depends on stock and the delivery date. */
export const getExchangeOptions = (publicId: string) => apiGet<ExchangeOptions>(`/exchanges/options/${publicId}/`);
