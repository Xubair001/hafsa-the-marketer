import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Container } from "@/components/ui/Container";
import { getCategoryTree } from "@/features/catalog/api/get-category-tree";
import { ProductGridSkeleton } from "@/features/catalog/components/ProductGridSkeleton";
import { ProductListing } from "@/features/catalog/components/ProductListing";
import { findCategoryBySlug } from "@/features/catalog/lib/find-category";
import { hasRefinements, parseListingState } from "@/features/catalog/lib/listing-state";

const ALL_PRODUCTS_SLUG = "all";

export async function generateMetadata({ params, searchParams }: PageProps<"/collections/[slug]">): Promise<Metadata> {
  const [{ slug }, raw] = await Promise.all([params, searchParams]);
  const title = await resolveTitle(slug);
  return {
    title: title ?? "Collection",
    // Every filter combination is a different address for the same products: keep search engines
    // on the plain category page and out of the endless variations.
    alternates: { canonical: `/collections/${slug}` },
    robots: hasRefinements(parseListingState(raw)) ? { index: false, follow: true } : undefined,
  };
}

export default function CollectionPage({ params, searchParams }: PageProps<"/collections/[slug]">) {
  return (
    <Container className="py-12">
      <Suspense fallback={<ProductGridSkeleton />}>
        <CollectionContent params={params} searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function resolveTitle(slug: string): Promise<string | undefined> {
  if (slug === ALL_PRODUCTS_SLUG) return "All products";
  return findCategoryBySlug(await getCategoryTree(), slug)?.name;
}

async function CollectionContent({ params, searchParams }: Pick<PageProps<"/collections/[slug]">, "params" | "searchParams">) {
  const [{ slug }, raw] = await Promise.all([params, searchParams]);
  const title = await resolveTitle(slug);
  if (!title) notFound();

  return (
    <>
      <header className="mb-10 text-center">
        <h1 className="text-4xl sm:text-5xl">{title}</h1>
      </header>
      <ProductListing
        basePath={`/collections/${slug}`}
        state={parseListingState(raw)}
        category={slug === ALL_PRODUCTS_SLUG ? undefined : slug}
      />
    </>
  );
}
