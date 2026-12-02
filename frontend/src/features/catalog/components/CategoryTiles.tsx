import Image from "next/image";
import Link from "next/link";

import type { CategoryNode } from "../types";

/** Large tappable tiles for the top-level categories. */
export function CategoryTiles({ categories }: { categories: CategoryNode[] }) {
  return (
    <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
      {categories.map((category) => (
        <li key={category.id}>
          <Link
            href={`/collections/${category.slug}`}
            className="group relative flex aspect-[4/5] items-end justify-center overflow-hidden rounded-card bg-surface p-5"
          >
            {category.image && (
              <Image
                src={category.image}
                alt=""
                fill
                sizes="(min-width: 1024px) 25vw, 50vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
            )}
            <span className="relative z-10 bg-canvas/90 px-5 py-2 text-xs font-medium uppercase tracking-[0.2em] transition-colors group-hover:bg-ink group-hover:text-canvas">
              {category.name}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
