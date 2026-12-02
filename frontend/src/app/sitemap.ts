import type { MetadataRoute } from "next";

import { getAllProductEntries } from "@/features/catalog/api/get-all-products";
import { getCategoryTree } from "@/features/catalog/api/get-category-tree";
import type { CategoryNode } from "@/features/catalog/types";
import { CONTENT_PAGES } from "@/features/content/pages";
import { SITE_URL } from "@/lib/config";

const flatten = (nodes: CategoryNode[]): CategoryNode[] => nodes.flatMap((node) => [node, ...flatten(node.children)]);

/** The list of public pages search engines should know about: home, collections, products, information. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, products] = await Promise.all([getCategoryTree(), getAllProductEntries()]);

  return [
    { url: `${SITE_URL}/`, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/collections/all`, changeFrequency: "daily", priority: 0.9 },
    ...flatten(categories).map((category) => ({
      url: `${SITE_URL}/collections/${category.slug}`,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    ...products.map((product) => ({
      url: `${SITE_URL}/products/${product.slug}`,
      lastModified: product.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...CONTENT_PAGES.map((page) => ({
      url: `${SITE_URL}/pages/${page.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.3,
    })),
  ];
}
