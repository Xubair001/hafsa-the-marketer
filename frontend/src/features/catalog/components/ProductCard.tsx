import Image from "next/image";
import Link from "next/link";

import { WishlistButton } from "@/features/wishlist/components/WishlistButton";
import { formatPrice } from "@/lib/format-price";

import type { ProductListItem } from "../types";

type ProductCardProps = {
  product: ProductListItem;
  /** Mark above-the-fold cards so their image loads first. */
  priority?: boolean;
};

export function ProductCard({ product, priority = false }: ProductCardProps) {
  const { name, code, slug, cover_image, hover_image, starting_price_minor, compare_at_price_minor } = product;
  const isOnSale = compare_at_price_minor !== null && starting_price_minor !== null;

  return (
    <article className="group relative">
      <Link href={`/products/${slug}`} className="block">
        <div className="relative aspect-[3/4] overflow-hidden rounded-card bg-surface">
          {cover_image ? (
            <>
              <Image
                src={cover_image}
                alt={name}
                fill
                priority={priority}
                sizes="(min-width: 1024px) 25vw, 50vw"
                className="object-cover transition-opacity duration-500 group-hover:opacity-0"
              />
              {hover_image && (
                <Image
                  src={hover_image}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 25vw, 50vw"
                  className="object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                />
              )}
            </>
          ) : (
            <div className="flex h-full items-center justify-center font-display text-3xl text-accent">
              {code}
            </div>
          )}
          {isOnSale && (
            <span className="absolute left-3 top-3 bg-ink px-2.5 py-1 text-[0.65rem] font-medium uppercase tracking-[0.18em] text-canvas">
              Sale
            </span>
          )}
        </div>
        <div className="mt-4 space-y-1 text-center">
          <h3 className="font-display text-xl leading-snug">{name}</h3>
          <p className="text-xs uppercase tracking-[0.18em] text-muted">{code}</p>
          {starting_price_minor !== null && (
            <p className="text-sm">
              {isOnSale && (
                <span className="mr-2 text-muted line-through">{formatPrice(compare_at_price_minor)}</span>
              )}
              <span>{formatPrice(starting_price_minor)}</span>
            </p>
          )}
        </div>
      </Link>
      {/* Beside the link, not inside it: a button must not live inside an anchor. */}
      <div className="absolute right-2 top-2 z-10">
        <WishlistButton productId={product.public_id} productName={name} />
      </div>
    </article>
  );
}
