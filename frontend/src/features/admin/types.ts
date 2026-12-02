export type DashboardSummary = {
  currency: string;
  today: { orders: number; revenue_minor: number };
  pending_orders: number;
  low_stock: {
    count: number;
    items: { variant_id: number; product_id: number; product_code: string; product_name: string; size: string; available: number }[];
  };
  sales_last_7_days: { date: string; orders: number; revenue_minor: number }[];
  top_products_30_days: { product_code: string; product_name: string; units: number; revenue_minor: number }[];
  recent_orders: { id: number; number: string; recipient_name: string; status: string; status_label: string; total_minor: number; created_at: string }[];
};

export type AdminOrderListItem = {
  id: number;
  number: string;
  status: string;
  status_label: string;
  payment_method_label: string;
  payment_status: string;
  recipient_name: string;
  city: string;
  currency: string;
  total_minor: number;
  created_at: string;
  item_count: number;
};

export type AdminOrderDetail = AdminOrderListItem & {
  public_id: string;
  email: string;
  phone_number: string;
  line_1: string;
  line_2: string;
  state_or_province: string;
  postal_code: string;
  country_code: string;
  subtotal_minor: number;
  shipping_minor: number;
  discount_minor: number;
  customer_note: string;
  items: { product_name: string; product_code: string; sku: string; size: string; quantity: number; unit_price_minor: number; line_total_minor: number }[];
  history: { from_status: string; to_status: string; note: string; changed_by: string | null; created_at: string }[];
  allowed_next_statuses: { value: string; label: string }[];
};

export type Paginated<T> = { count: number; next: string | null; previous: string | null; results: T[] };

export const ORDER_STATUSES = [
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "packed", label: "Packed" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
  { value: "returned", label: "Returned" },
] as const;
