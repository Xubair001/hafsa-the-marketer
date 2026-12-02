import Link from "next/link";

import type { CategoryNode } from "@/features/catalog/types";

type CategoryNavProps = { categories: CategoryNode[] };

/** Desktop navigation. Sub-categories appear in a dropdown on hover or keyboard focus. */
export function CategoryNav({ categories }: CategoryNavProps) {
  return (
    <nav aria-label="Main" className="hidden lg:block">
      <ul className="flex items-center justify-center gap-10">
        {categories.map((category) => (
          <li key={category.id} className="group relative">
            <Link
              href={`/collections/${category.slug}`}
              className="block py-4 text-xs font-medium uppercase tracking-[0.2em] transition-colors hover:text-accent-strong"
            >
              {category.name}
            </Link>
            {category.children.length > 0 && (
              <ul className="invisible absolute left-1/2 top-full z-40 min-w-52 -translate-x-1/2 border border-line bg-canvas py-3 opacity-0 shadow-lift transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                {category.children.map((child) => (
                  <li key={child.id}>
                    <Link
                      href={`/collections/${child.slug}`}
                      className="block px-6 py-2 text-sm text-muted transition-colors hover:text-ink"
                    >
                      {child.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
