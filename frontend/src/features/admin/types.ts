export type DashboardSummary = {
  currency: string;
  today: { orders: number; revenue_minor: number };
  pending_orders: number;
  open_messages: number;
  exchanges_waiting: number;
  restock_waiting: number;
  last_30_days: {
    orders: number;
    revenue_minor: number;
    average_order_minor: number;
    previous_orders: number;
    previous_revenue_minor: number;
  };
  customers: { total: number; new_last_7_days: number };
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
  coupon_code: string;
  customer_note: string;
  courier_name: string;
  tracking_number: string;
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

export type AdminCategory = {
  id: number;
  name: string;
  slug: string;
  parent: number | null;
  parent_name: string | null;
  description: string;
  sort_order: number;
  is_active: boolean;
  image: string | null;
  product_count: number;
};

export type AdminVariant = {
  id: number;
  sku: string;
  size: string;
  price_minor: number;
  compare_at_price_minor: number | null;
  currency: string;
  is_active: boolean;
  on_hand: number;
  reserved: number;
  available: number;
};

export type AdminImage = { id: number; image: string; alt_text: string; position: number };

export type AdminProductListItem = {
  id: number;
  code: string;
  name: string;
  slug: string;
  status: string;
  is_featured: boolean;
  on_sale: boolean;
  category_name: string;
  cover_image: string | null;
  starting_price_minor: number | null;
  available_units: number;
  variant_count: number;
  created_at: string;
};

export type AdminProductDetail = {
  id: number;
  code: string;
  name: string;
  slug: string;
  category: number;
  category_name: string;
  description: string;
  fabric: string;
  care_instructions: string;
  size_chart: string;
  status: "draft" | "active" | "archived";
  is_featured: boolean;
  seo_title: string;
  seo_description: string;
  created_at: string;
  updated_at: string;
  images: AdminImage[];
  variants: AdminVariant[];
};

export const SIZE_OPTIONS = [
  { value: "UNSTITCHED", label: "Unstitched" },
  { value: "XS", label: "XS" },
  { value: "S", label: "S" },
  { value: "M", label: "M" },
  { value: "L", label: "L" },
  { value: "XL", label: "XL" },
  { value: "XXL", label: "XXL" },
  { value: "FREE", label: "Free size" },
] as const;

export type AdminMessage = {
  id: number;
  name: string;
  email: string;
  phone_number: string;
  message: string;
  is_resolved: boolean;
  resolved_at: string | null;
  resolved_by_email: string | null;
  created_at: string;
};

export type AdminCoupon = {
  id: number;
  code: string;
  description: string;
  kind: "percent" | "fixed";
  value: number;
  min_subtotal_minor: number;
  max_discount_minor: number | null;
  starts_at: string | null;
  ends_at: string | null;
  usage_limit: number | null;
  times_used: number;
  is_active: boolean;
  created_at: string;
};

export type AdminShippingRule = {
  id: number;
  name: string;
  country_code: string;
  fee_minor: number;
  free_over_minor: number | null;
  is_active: boolean;
};

export type AdminExchange = {
  id: number;
  order_id: number;
  order_number: string;
  customer_name: string;
  customer_email: string;
  product_name: string;
  quantity: number;
  current_size: string;
  requested_size: string;
  reason: string;
  reason_label: string;
  note: string;
  status: string;
  status_label: string;
  staff_note: string;
  created_at: string;
  resolved_at: string | null;
  allowed_next_statuses: { value: string; label: string }[];
};

export type AdminStockDemand = {
  variant_id: number;
  product_name: string;
  product_code: string;
  size: string;
  waiting: number;
};

export type AdminCustomer = {
  email: string;
  name: string;
  phone_number: string;
  orders: number;
  spent_minor: number | null;
  last_order_at: string;
  has_account: boolean;
};

export type AdminStockRow = {
  variant_id: number;
  product_id: number;
  product_name: string;
  product_code: string;
  size: string;
  sku: string;
  on_hand: number;
  reserved: number;
  available: number;
  threshold: number;
};

export type AdminTeamMember = {
  id: number;
  email: string;
  full_name: string;
  staff_role: "owner" | "manager" | "staff";
  is_active: boolean;
  last_login: string | null;
  created_at: string;
};

export type AdminAuditEntry = {
  id: number;
  created_at: string;
  actor_email: string;
  summary: string;
  method: string;
  path: string;
  object_id: string;
};

export type AdminBanner = {
  id: number;
  placement: "hero" | "promo";
  eyebrow: string;
  heading: string;
  text: string;
  button_label: string;
  button_url: string;
  image: string | null;
  is_active: boolean;
  sort_order: number;
};

export type AdminReview = {
  id: number;
  product_name: string;
  product_code: string;
  product_slug: string;
  author_name: string;
  rating: number;
  title: string;
  body: string;
  is_published: boolean;
  created_at: string;
};

export type AdminEditablePage = { slug: string; default_title: string; customised: boolean };

export type AdminPageContent = { slug: string; title: string; description: string; body: string; updated_at: string };

export type AdminRedirect = { id: number; from_path: string; to_path: string; is_permanent: boolean; created_at: string };
