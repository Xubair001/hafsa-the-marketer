export type CartLine = {
  id: number;
  variant_id: number;
  product_name: string;
  product_code: string;
  product_slug: string;
  size: string;
  image: string | null;
  quantity: number;
  unit_price_minor: number;
  line_total_minor: number;
  is_available: boolean;
  available_quantity: number;
};

export type Cart = {
  lines: CartLine[];
  item_count: number;
  subtotal_minor: number;
  currency: string;
  coupon_code: string;
  discount_minor: number;
  /** Why the coupon on the bag is not working right now (empty when it is). */
  coupon_problem: string;
  shipping_minor: number;
  total_minor: number;
  has_unavailable_lines: boolean;
};
