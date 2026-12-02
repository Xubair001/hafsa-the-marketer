import { SectionHeading } from "@/components/ui/SectionHeading";

import { getProducts } from "../api/get-products";
import { ProductRail } from "./ProductRail";

type RelatedProductsProps = { categorySlug: string; excludeCode: string };

/** "You may also like": other pieces from the same category, as a sideways row. */
export async function RelatedProducts({ categorySlug, excludeCode }: RelatedProductsProps) {
  const { results } = await getProducts({ category: categorySlug, page_size: 9 });
  const related = results.filter((product) => product.code !== excludeCode).slice(0, 8);
  if (related.length === 0) return null;

  return (
    <section aria-labelledby="related-heading" className="mt-20">
      <SectionHeading
        title="You may also like"
        eyebrow="More to explore"
        action={{ href: `/collections/${categorySlug}`, label: "View all" }}
      />
      <ProductRail label="You may also like" products={related} />
    </section>
  );
}
