import { cacheLife, cacheTag } from "next/cache";

import { apiGet } from "@/lib/api-client";
import { IS_PREVIEW } from "@/lib/config";

export type Banner = {
  id: number;
  placement: "hero" | "promo";
  eyebrow: string;
  heading: string;
  text: string;
  button_label: string;
  button_url: string;
  image: string | null;
};

/** The banners the owner has switched on. Cached; refreshed when they change. Empty means "use the defaults". */
export async function getBanners(): Promise<Banner[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("banners");

  if (IS_PREVIEW) return [];
  try {
    return await apiGet<Banner[]>("/banners/");
  } catch {
    return [];
  }
}
