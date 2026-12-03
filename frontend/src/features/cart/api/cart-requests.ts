import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api-browser";

import { announceCartChange } from "../cart-events";
import type { Cart } from "../types";

function announce(cart: Cart): Cart {
  announceCartChange(cart.item_count);
  return cart;
}

export const fetchCart = async (): Promise<Cart> => announce(await apiGet<Cart>("/cart/"));

export const addToCart = async (variantId: number, quantity = 1): Promise<Cart> =>
  announce(await apiPost<Cart>("/cart/items/", { variant_id: variantId, quantity }));

export const setCartItemQuantity = async (itemId: number, quantity: number): Promise<Cart> =>
  announce(await apiPatch<Cart>(`/cart/items/${itemId}/`, { quantity }));

export const removeCartItem = async (itemId: number): Promise<Cart> =>
  announce(await apiDelete<Cart>(`/cart/items/${itemId}/`));

export const applyCoupon = async (code: string): Promise<Cart> =>
  announce(await apiPost<Cart>("/cart/coupon/", { code }));

export const removeCoupon = async (): Promise<Cart> => announce(await apiDelete<Cart>("/cart/coupon/"));
