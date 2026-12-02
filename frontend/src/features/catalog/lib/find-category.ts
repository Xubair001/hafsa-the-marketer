import type { CategoryNode } from "../types";

/** Finds a category by slug anywhere in the tree. */
export function findCategoryBySlug(tree: CategoryNode[], slug: string): CategoryNode | undefined {
  for (const node of tree) {
    if (node.slug === slug) return node;
    const found = findCategoryBySlug(node.children, slug);
    if (found) return found;
  }
  return undefined;
}
