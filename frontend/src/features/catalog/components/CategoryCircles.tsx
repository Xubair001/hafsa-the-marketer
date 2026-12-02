import Image from "next/image";
import Link from "next/link";

import { HorizontalRail } from "@/components/ui/HorizontalRail";

import type { CategoryNode } from "../types";

/** Round category pictures in a swipeable row: quick shortcuts, like the top of a shop window. */
export function CategoryCircles({ categories }: { categories: CategoryNode[] }) {
  return (
    <HorizontalRail
      label="Shop by category"
      arrowTop="40%"
      itemClassName="basis-[34%] sm:basis-[22%] lg:basis-[calc((100%-4.5rem)/4)]"
    >
      {categories.map((category) => (
        <Link key={category.id} href={`/collections/${category.slug}`} className="group block text-center">
          <span className="relative mx-auto block aspect-square w-full overflow-hidden rounded-full bg-surface ring-1 ring-line transition-shadow group-hover:shadow-soft">
            {category.image && (
              <Image
                src={category.image}
                alt=""
                fill
                sizes="(min-width: 1024px) 22vw, 34vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
            )}
          </span>
          <span className="mt-4 block text-xs font-medium uppercase tracking-[0.2em] transition-colors group-hover:text-accent-strong">
            {category.name}
          </span>
        </Link>
      ))}
    </HorizontalRail>
  );
}
