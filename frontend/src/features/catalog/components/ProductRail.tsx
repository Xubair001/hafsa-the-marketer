import { HorizontalRail } from "@/components/ui/HorizontalRail";

import type { ProductListItem } from "../types";
import { ProductCard } from "./ProductCard";

type ProductRailProps = { label: string; products: ProductListItem[]; priorityCount?: number };

/** Products in one sideways-scrolling row (curated sets such as New in or You may also like). */
export function ProductRail({ label, products, priorityCount = 0 }: ProductRailProps) {
  return (
    <HorizontalRail label={label}>
      {products.map((product, index) => (
        <ProductCard key={product.public_id} product={product} priority={index < priorityCount} />
      ))}
    </HorizontalRail>
  );
}
