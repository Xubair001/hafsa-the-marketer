import { Suspense } from "react";

import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { getCategoryTree } from "@/features/catalog/api/get-category-tree";
import { getProducts } from "@/features/catalog/api/get-products";
import { CategoryTiles } from "@/features/catalog/components/CategoryTiles";
import { ProductRail } from "@/features/catalog/components/ProductRail";
import { ProductGridSkeleton } from "@/features/catalog/components/ProductGridSkeleton";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Container className="space-y-24 pt-16">
        <section aria-labelledby="shop-by-category">
          <SectionHeading title="Shop by category" eyebrow="Collections" />
          <Suspense fallback={<ProductGridSkeleton count={4} />}>
            <Categories />
          </Suspense>
        </section>

        <section aria-labelledby="new-in">
          <SectionHeading
            title="New in"
            eyebrow="Just arrived"
            action={{ href: "/collections/all?ordering=-newest", label: "View all" }}
          />
          <Suspense fallback={<ProductGridSkeleton count={4} />}>
            <NewIn />
          </Suspense>
        </section>

        <section aria-labelledby="trendsetters">
          <SectionHeading
            title="Trendsetters"
            eyebrow="Most loved"
            action={{ href: "/collections/all?featured=true", label: "View all" }}
          />
          <Suspense fallback={<ProductGridSkeleton count={4} />}>
            <Trendsetters />
          </Suspense>
        </section>
      </Container>
    </>
  );
}

function Hero() {
  return (
    <section className="bg-surface">
      <Container className="flex min-h-[26rem] flex-col items-center justify-center py-16 text-center sm:min-h-[32rem]">
        <p className="mb-4 text-xs uppercase tracking-[0.35em] text-accent-strong">The new season</p>
        <h1 className="max-w-3xl text-5xl sm:text-7xl">Quietly beautiful clothing, made to be worn</h1>
        <p className="mt-6 max-w-xl text-base text-muted">
          Unstitched, pret and luxury pret, crafted with care and delivered to your door.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <ButtonLink href="/collections/all?ordering=-newest" size="lg">Shop new in</ButtonLink>
          <ButtonLink href="/collections/all" variant="outline" size="lg">
            Browse all
          </ButtonLink>
        </div>
      </Container>
    </section>
  );
}

async function Categories() {
  const categories = await getCategoryTree();
  return <CategoryTiles categories={categories} />;
}

async function NewIn() {
  const { results } = await getProducts({ ordering: "-newest", page_size: 10 });
  return <ProductRail label="New in" products={results} priorityCount={4} />;
}

async function Trendsetters() {
  const { results } = await getProducts({ featured: true, page_size: 10 });
  return <ProductRail label="Trendsetters" products={results} />;
}
