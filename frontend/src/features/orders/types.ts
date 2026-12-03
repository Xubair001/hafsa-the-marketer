export type OrderItem = {
  id: number;
  product_name: string;
  product_code: string;
  size: string;
  quantity: number;
  unit_price_minor: number;
  line_total_minor: number;
};

export type TimelineEvent = { status: string; label: string; at: string };

export type OrderDetail = {
  public_id: string;
  number: string;
  status: string;
  status_label: string;
  courier_name: string;
  tracking_number: string;
  timeline: TimelineEvent[];
  payment_method: string;
  payment_method_label: string;
  payment_status: string;
  currency: string;
  subtotal_minor: number;
  shipping_minor: number;
  discount_minor: number;
  coupon_code: string;
  total_minor: number;
  created_at: string;
  delivery_to: { recipient_name: string; city: string };
  items: OrderItem[];
};

export type OrderInvoice = OrderDetail & {
  delivery_address: {
    recipient_name: string;
    line_1: string;
    line_2: string;
    city: string;
    state_or_province: string;
    postal_code: string;
    country_code: string;
  };
};

export type OrderSummary = {
  public_id: string;
  number: string;
  status: string;
  status_label: string;
  currency: string;
  total_minor: number;
  created_at: string;
  item_count: number;
};

export type CheckoutInput = {
  email: string;
  phone_number: string;
  recipient_name: string;
  line_1: string;
  line_2?: string;
  city: string;
  state_or_province?: string;
  postal_code?: string;
  country_code: string;
  payment_method: "cod" | "card";
  customer_note?: string;
};
