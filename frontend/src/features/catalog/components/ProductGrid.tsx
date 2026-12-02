import type { ProductListItem } from "../types";
import { ProductCard } from "./ProductCard";

type ProductGridProps = {
  products: ProductListItem[];
  /** Extra grid cells after the products (for example loading placeholders). */
  trailing?: React.ReactNode;
  /** How many leading cards to load eagerly (above the fold). */
  priorityCount?: number;
};

/** 2 columns on phones, 4 on desktop; portrait cards. */
export function ProductGrid({ products, trailing, priorityCount = 0 }: ProductGridProps) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
      {products.map((product, index) => (
        <li key={product.public_id}>
          <ProductCard product={product} priority={index < priorityCount} />
        </li>
      ))}
      {trailing}
    </ul>
  );
}
