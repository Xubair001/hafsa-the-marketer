import { fetchAsVisitor } from "@/lib/api-visitor";

import type { Address, User } from "../types";

/** The signed-in customer, or null when signed out. */
export function getCurrentUser(): Promise<User | null> {
  return fetchAsVisitor<User>("/auth/me/");
}

export async function getMyAddresses(): Promise<Address[]> {
  return (await fetchAsVisitor<Address[]>("/auth/addresses/")) ?? [];
}
