import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";

import { Container } from "@/components/ui/Container";
import { Skeleton } from "@/components/ui/Skeleton";
import { POLICY } from "@/features/content/store-policy";
import { TrackView } from "@/components/analytics/TrackView";
import { findRedirect } from "@/features/content/api/find-redirect";
import { getProduct } from "@/features/catalog/api/get-product";
import { ProductGallery } from "@/features/catalog/components/ProductGallery";
import { RelatedProducts } from "@/features/catalog/components/RelatedProducts";
import { PurchasePanel } from "@/features/catalog/components/PurchasePanel";
import type { ProductDetail } from "@/features/catalog/types";
import { getReviews } from "@/features/reviews/api/get-reviews";
import { ReviewsSection } from "@/features/reviews/components/ReviewsSection";
import { Stars } from "@/features/reviews/components/Stars";
import type { RatingSummary } from "@/features/reviews/types";

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return { title: "Product not found" };

  return {
    title: product.seo_title || `${product.name} (${product.code})`,
    description: product.seo_description || product.description.slice(0, 160),
    openGraph: { images: product.cover_image ? [product.cover_image] : undefined },
  };
}

export default function ProductPage({ params }: PageProps<"/products/[slug]">) {
  return (
    <Container className="py-10 lg:py-14">
      <Suspense fallback={<Skeleton className="aspect-[3/4] max-w-xl" />}>
        <ProductContent params={params} />
      </Suspense>
    </Container>
  );
}

async function ProductContent({ params }: Pick<PageProps<"/products/[slug]">, "params">) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) {
    // A renamed product keeps its old link working.
    const moved = await findRedirect(`/products/${slug}`);
    if (moved) permanentRedirect(moved.to_path);
    notFound();
  }

  const { summary } = await getReviews(slug);

  return (
    <>
      <ProductJsonLd product={product} rating={summary} />
      <nav aria-label="Breadcrumb" className="mb-8 text-xs uppercase tracking-[0.18em] text-muted">
        <Link href="/" className="hover:text-ink">Home</Link>
        <span aria-hidden> / </span>
        <Link href={`/collections/${product.category.slug}`} className="hover:text-ink">
          {product.category.name}
        </Link>
      </nav>

      <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <ProductGallery images={product.images} productName={product.name} />

        <div className="lg:sticky lg:top-40 lg:self-start">
          <p className="mb-2 text-xs uppercase tracking-[0.25em] text-accent-strong">{product.code}</p>
          <h1 className={`${summary.count > 0 ? "mb-3" : "mb-6"} text-4xl sm:text-5xl`}>{product.name}</h1>
          {summary.count > 0 && summary.average !== null && (
            <p className="mb-6 flex items-center gap-2 text-sm">
              <Stars rating={summary.average} />
              <a href="#reviews" className="text-muted hover:text-ink">{summary.average.toFixed(1)} ({summary.count})</a>
            </p>
          )}
          <TrackView id={product.code} name={product.name} priceMinor={product.variants[0]?.price_minor ?? 0} />
          <PurchasePanel variants={product.variants} productId={product.public_id} productName={product.name} />

          <div className="mt-10 divide-y divide-line border-y border-line">
            <DetailSection title="Description">
              <p>{product.description}</p>
              {product.fabric && <p className="mt-2 text-muted">Fabric: {product.fabric}</p>}
            </DetailSection>
            {product.care_instructions && (
              <DetailSection title="Care guide">
                <p>{product.care_instructions}</p>
              </DetailSection>
            )}
            {product.size_chart && (
              <DetailSection title="Size chart">
                <SizeChart chart={product.size_chart} />
              </DetailSection>
            )}
            <DetailSection title="Shipping and exchange">
              <p>
                Free shipping across Pakistan. Exchanges are accepted within {POLICY.exchangeWindowHours} hours of
                delivery for damaged or wrong-size items. Read our{" "}
                <Link href="/pages/shipping-policy" className="border-b border-accent">shipping policy</Link> and{" "}
                <Link href="/pages/exchange-policy" className="border-b border-accent">exchange policy</Link>.
              </p>
            </DetailSection>
          </div>
        </div>
      </div>

      <Suspense fallback={null}>
        <ReviewsSection slug={slug} />
      </Suspense>

      <Suspense fallback={null}>
        <RelatedProducts categorySlug={product.category.slug} excludeCode={product.code} />
      </Suspense>
    </>
  );
}

function SizeChart({ chart }: { chart: string }) {
  const [header, ...rows] = chart.split("\n").map((line) => line.split(",").map((cell) => cell.trim()));
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-line">
            {header.map((cell, index) => (
              <th key={index} scope="col" className="py-2 pr-4 font-medium">{cell}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-b border-line/60">
              {row.map((cell, cellIndex) => (cellIndex === 0
                ? <th key={cellIndex} scope="row" className="py-2 pr-4 font-medium">{cell}</th>
                : <td key={cellIndex} className="py-2 pr-4 text-muted">{cell}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group py-4" open={title === "Description"}>
      <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium uppercase tracking-[0.18em]">
        {title}
        <span aria-hidden className="text-lg transition-transform group-open:rotate-45">+</span>
      </summary>
      <div className="pt-3 text-sm leading-relaxed">{children}</div>
    </details>
  );
}

/** Structured data so search engines can show price and availability. */
function ProductJsonLd({ product, rating }: { product: ProductDetail; rating: RatingSummary }) {
  const prices = product.variants.map((variant) => variant.price_minor / 100);
  const inStock = product.variants.some((variant) => variant.stock_status !== "out_of_stock");
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.code,
    description: product.description,
    image: product.images.map((image) => image.image),
    ...(rating.count > 0 && rating.average !== null
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: rating.average, reviewCount: rating.count } }
      : {}),
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: product.variants[0]?.currency ?? "PKR",
      lowPrice: Math.min(...prices),
      highPrice: Math.max(...prices),
      availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };
  // "<" is escaped so product text can never close the script tag.
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
