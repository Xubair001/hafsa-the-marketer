import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Container } from "@/components/ui/Container";
import { getCategoryTree } from "@/features/catalog/api/get-category-tree";
import { getProducts } from "@/features/catalog/api/get-products";
import { ProductGrid } from "@/features/catalog/components/ProductGrid";
import { ProductGridSkeleton } from "@/features/catalog/components/ProductGridSkeleton";
import { findCategoryBySlug } from "@/features/catalog/lib/find-category";
import { parseProductQuery } from "@/features/catalog/lib/parse-product-query";

const ALL_PRODUCTS_SLUG = "all";

export async function generateMetadata({ params }: PageProps<"/collections/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const title = await resolveTitle(slug);
  return { title: title ?? "Collection" };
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

async function CollectionContent({
  params,
  searchParams,
}: Pick<PageProps<"/collections/[slug]">, "params" | "searchParams">) {
  const [{ slug }, rawQuery] = await Promise.all([params, searchParams]);
  const title = await resolveTitle(slug);
  if (!title) notFound();

  const query = parseProductQuery(rawQuery);
  const products = await getProducts({
    ...query,
    category: slug === ALL_PRODUCTS_SLUG ? undefined : slug,
  });

  return (
    <>
      <header className="mb-10 text-center">
        <h1 className="text-4xl sm:text-5xl">{title}</h1>
        <p className="mt-2 text-sm text-muted">
          {products.count} {products.count === 1 ? "piece" : "pieces"}
        </p>
      </header>

      {products.results.length === 0 ? (
        <p className="py-20 text-center text-muted">Nothing here yet. Please check back soon.</p>
      ) : (
        <ProductGrid products={products.results} priorityCount={4} />
      )}

      <Pagination slug={slug} query={query} hasNext={products.next !== null} />
    </>
  );
}

function Pagination({
  slug,
  query,
  hasNext,
}: {
  slug: string;
  query: ReturnType<typeof parseProductQuery>;
  hasNext: boolean;
}) {
  const page = query.page ?? 1;
  if (page === 1 && !hasNext) return null;

  const hrefForPage = (target: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...query, page: target })) {
      if (value !== undefined) params.set(key, String(value));
    }
    return `/collections/${slug}?${params.toString()}`;
  };

  const linkClasses =
    "border border-ink px-6 py-2 text-xs uppercase tracking-[0.2em] transition-colors hover:bg-ink hover:text-canvas";

  return (
    <nav aria-label="Pagination" className="mt-14 flex items-center justify-center gap-4">
      {page > 1 && (
        <Link href={hrefForPage(page - 1)} className={linkClasses}>
          Previous
        </Link>
      )}
      <span className="text-sm text-muted">Page {page}</span>
      {hasNext && (
        <Link href={hrefForPage(page + 1)} className={linkClasses}>
          Next
        </Link>
      )}
    </nav>
  );
}
