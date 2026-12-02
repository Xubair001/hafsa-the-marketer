import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getCategoryTree } from "@/features/catalog/api/get-category-tree";
import { ProductGridSkeleton } from "@/features/catalog/components/ProductGridSkeleton";
import { ProductListing } from "@/features/catalog/components/ProductListing";
import { parseListingState } from "@/features/catalog/lib/listing-state";

// Search results are never useful to index: they are endless variations of the catalog.
export const metadata: Metadata = { title: "Search", robots: { index: false, follow: true } };

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <Container className="py-12">
      <Suspense fallback={<ProductGridSkeleton />}>
        <SearchContent searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function SearchContent({ searchParams }: Pick<PageProps<"/search">, "searchParams">) {
  const state = parseListingState(await searchParams);

  return (
    <>
      <header className="mx-auto mb-10 max-w-2xl text-center">
        <h1 className="mb-6 text-4xl sm:text-5xl">{state.q ? `Results for “${state.q}”` : "Search"}</h1>
        <form action="/search" role="search" className="flex gap-2">
          <label htmlFor="search-input" className="sr-only">Search the shop</label>
          <input
            id="search-input"
            name="q"
            type="search"
            defaultValue={state.q}
            placeholder="Search by name, code, fabric or category"
            autoFocus={!state.q}
            maxLength={80}
            className="flex-1 border border-line bg-canvas px-4 py-3 text-base outline-none focus:border-ink"
          />
          <Button type="submit">Search</Button>
        </form>
      </header>

      {state.q ? <ProductListing basePath="/search" state={state} /> : <BrowseSuggestions />}
    </>
  );
}

async function BrowseSuggestions() {
  const categories = await getCategoryTree();
  return (
    <div className="text-center">
      <p className="mb-4 text-sm text-muted">Or browse a collection</p>
      <ul className="flex flex-wrap justify-center gap-3">
        {categories.map((category) => (
          <li key={category.id}>
            <Link href={`/collections/${category.slug}`} className="border border-line px-5 py-2 text-sm hover:border-ink">
              {category.name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
