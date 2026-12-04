import Image from "next/image";
import { Suspense } from "react";

import { ButtonLink } from "@/components/ui/Button";
import { SiteJsonLd } from "@/components/SiteJsonLd";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { getCategoryTree } from "@/features/catalog/api/get-category-tree";
import { getProducts } from "@/features/catalog/api/get-products";
import { CategoryCircles } from "@/features/catalog/components/CategoryCircles";
import { ExploreMore } from "@/features/catalog/components/ExploreMore";
import { CategoryTiles } from "@/features/catalog/components/CategoryTiles";
import { ProductRail } from "@/features/catalog/components/ProductRail";
import { getBanners, type Banner } from "@/features/content/api/get-banners";
import { ProductGridSkeleton } from "@/features/catalog/components/ProductGridSkeleton";

export default function HomePage() {
  return (
    <>
      <SiteJsonLd />
      <Suspense fallback={<HeroView />}>
        <Hero />
      </Suspense>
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

        <Suspense fallback={<PromoView />}>
          <Promo />
        </Suspense>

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

async function Hero() {
  const banner = (await getBanners()).find((item) => item.placement === "hero");
  return <HeroView banner={banner} />;
}

/** The owner's opening banner when there is one, otherwise the standard welcome. */
function HeroView({ banner }: { banner?: Banner }) {
  const eyebrow = banner ? banner.eyebrow : "The new season";
  const heading = banner?.heading ?? "Quietly beautiful clothing, made to be worn";
  const text = banner ? banner.text : "Unstitched, pret and luxury pret, crafted with care and delivered to your door.";
  const hasPhoto = Boolean(banner?.image);
  return (
    <section className={`relative isolate ${hasPhoto ? "bg-ink text-canvas" : "bg-surface"}`}>
      {banner?.image && (
        <>
          <Image src={banner.image} alt="" fill priority sizes="100vw" className="-z-10 object-cover opacity-60" />
          <div className="absolute inset-0 -z-10 bg-ink/30" />
        </>
      )}
      <Container className="flex min-h-[26rem] flex-col items-center justify-center py-16 text-center sm:min-h-[32rem]">
        {eyebrow && <p className={`mb-4 text-xs uppercase tracking-[0.35em] ${hasPhoto ? "text-accent" : "text-accent-strong"}`}>{eyebrow}</p>}
        <h1 className={`max-w-3xl text-5xl sm:text-7xl ${hasPhoto ? "text-canvas" : ""}`}>{heading}</h1>
        {text && <p className={`mt-6 max-w-xl text-base ${hasPhoto ? "text-canvas/80" : "text-muted"}`}>{text}</p>}
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          {banner ? (
            banner.button_label && banner.button_url && (
              <ButtonLink href={banner.button_url} size="lg" variant={hasPhoto ? "outline" : "primary"} className={hasPhoto ? "border-canvas text-canvas hover:bg-canvas hover:text-ink" : ""}>
                {banner.button_label}
              </ButtonLink>
            )
          ) : (
            <>
              <ButtonLink href="/collections/all?ordering=-newest" size="lg">Shop new in</ButtonLink>
              <ButtonLink href="/collections/all" variant="outline" size="lg">Browse all</ButtonLink>
            </>
          )}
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

async function Promo() {
  const banner = (await getBanners()).find((item) => item.placement === "promo");
  return <PromoView banner={banner} />;
}

function PromoView({ banner }: { banner?: Banner }) {
  const eyebrow = banner ? banner.eyebrow : "Delivered free";
  const heading = banner?.heading ?? "Free shipping across Pakistan on every order";
  const text = banner ? banner.text : "Pay when your parcel arrives with cash on delivery.";
  const label = banner ? banner.button_label : "Shop the collection";
  const href = banner ? banner.button_url : "/collections/all";
  return (
    <section aria-label="Offer" className="rounded-card bg-ink px-6 py-14 text-center text-canvas sm:py-20">
      {eyebrow && <p className="mb-3 text-xs uppercase tracking-[0.3em] text-accent">{eyebrow}</p>}
      <h2 className="mx-auto max-w-2xl text-3xl text-canvas sm:text-5xl">{heading}</h2>
      {text && <p className="mx-auto mt-4 max-w-lg text-sm text-canvas/70">{text}</p>}
      {label && href && (
        <ButtonLink href={href} variant="outline" size="lg" className="mt-8 border-canvas text-canvas hover:bg-canvas hover:text-ink">
          {label}
        </ButtonLink>
      )}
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
