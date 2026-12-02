import { cacheLife, cacheTag } from "next/cache";

import { apiGet } from "@/lib/api-client";

import type { CategoryNode } from "../types";

/** Top-level categories with their children. Cached; refreshed when categories change. */
export async function getCategoryTree(): Promise<CategoryNode[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("categories");

  return apiGet<CategoryNode[]>("/categories/");
}
