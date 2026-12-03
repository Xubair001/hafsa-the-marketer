export type ExchangeRequest = {
  id: number;
  order_item_id: number;
  product_name: string;
  current_size: string;
  requested_size: string;
  reason: string;
  reason_label: string;
  note: string;
  status: string;
  status_label: string;
  staff_note: string;
  created_at: string;
};

export type ExchangeOptions = {
  window_days: number;
  deadline: string | null;
  items: { id: number; product_name: string; size: string; has_open_request: boolean; available_sizes: string[] }[];
  requests: ExchangeRequest[];
};

export const EXCHANGE_REASONS = [
  { value: "too_small", label: "Too small" },
  { value: "too_large", label: "Too large" },
  { value: "faulty", label: "Faulty or damaged" },
  { value: "other", label: "Other" },
];
