import { Suspense } from "react";

import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { getCategoryTree } from "@/features/catalog/api/get-category-tree";
import { getProducts } from "@/features/catalog/api/get-products";
import { CategoryCircles } from "@/features/catalog/components/CategoryCircles";
import { ExploreMore } from "@/features/catalog/components/ExploreMore";
import { CategoryTiles } from "@/features/catalog/components/CategoryTiles";
import { ProductRail } from "@/features/catalog/components/ProductRail";
import { ProductGridSkeleton } from "@/features/catalog/components/ProductGridSkeleton";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Container className="space-y-24 pt-16">
        {/* Sideways rows: curated sets you flick through. */}
        <section aria-labelledby="shop-by-category">
          <SectionHeading title="Shop by category" eyebrow="Collections" />
          <Suspense fallback={<ProductGridSkeleton count={4} />}>
            <CategoryShortcuts />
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

        <PromoBanner />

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

        <section aria-labelledby="collections">
          <SectionHeading title="The collections" eyebrow="Browse" />
          <Suspense fallback={<ProductGridSkeleton count={4} />}>
            <Categories />
          </Suspense>
        </section>

        <PromiseStrip />

        {/* Endless list: keeps loading as you scroll down. */}
        <section aria-labelledby="explore">
          <SectionHeading title="Explore everything" eyebrow="Keep scrolling" />
          <Suspense fallback={<ProductGridSkeleton />}>
            <ExploreMore />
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

async function CategoryShortcuts() {
  const categories = await getCategoryTree();
  return <CategoryCircles categories={categories} />;
}

function PromoBanner() {
  return (
    <section aria-label="Offer" className="rounded-card bg-ink px-6 py-14 text-center text-canvas sm:py-20">
      <p className="mb-3 text-xs uppercase tracking-[0.3em] text-accent">Pay by card</p>
      <h2 className="mx-auto max-w-2xl text-3xl text-canvas sm:text-5xl">Extra 10% off on card payments</h2>
      <p className="mx-auto mt-4 max-w-lg text-sm text-canvas/70">Free shipping across Pakistan on every order.</p>
      <ButtonLink href="/collections/all" variant="outline" size="lg" className="mt-8 border-canvas text-canvas hover:bg-canvas hover:text-ink">
        Shop the collection
      </ButtonLink>
    </section>
  );
}

const PROMISES = [
  { title: "Free shipping", text: "Across Pakistan, on every order." },
  { title: "Cash on delivery", text: "Pay when your parcel arrives." },
  { title: "Easy exchange", text: "Within 24 hours of delivery." },
  { title: "Made with care", text: "Hand-finished, checked piece by piece." },
];

function PromiseStrip() {
  return (
    <section aria-label="Our promise">
      <ul className="grid grid-cols-2 gap-8 text-center lg:grid-cols-4">
        {PROMISES.map((promise) => (
          <li key={promise.title}>
            <p className="text-xs font-medium uppercase tracking-[0.2em]">{promise.title}</p>
            <p className="mt-2 text-sm text-muted">{promise.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
