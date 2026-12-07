import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { tabClasses } from "@/components/admin/tabs";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminReviews } from "@/features/admin/api/admin-server";
import { formatDateTime } from "@/features/admin/lib/format";
import { ReviewVisibilityButton } from "@/features/admin/reviews/ReviewVisibilityButton";
import { Stars } from "@/features/reviews/components/Stars";

export const metadata: Metadata = { title: "Reviews" };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const TABS = [
  { value: "", label: "All" },
  { value: "published", label: "In the shop" },
  { value: "hidden", label: "Hidden" },
];

export default function ReviewsPage({ searchParams }: PageProps<"/admin/reviews">) {
  return (
    <>
      <PageHeader title="Reviews" description="What customers who received a piece say about it. Hide anything that should not be public." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <ReviewsList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ReviewsList({ searchParams }: Pick<PageProps<"/admin/reviews">, "searchParams">) {
  const raw = await searchParams;
  const status = first(raw.status) ?? "";
  const page = Math.max(Number(first(raw.page)) || 1, 1);
  const reviews = await getAdminReviews({ status, page });

  return (
    <>
      <nav aria-label="Filter reviews" className="mb-6 flex gap-2">
        {TABS.map((tab) => (
          <Link key={tab.value} href={tab.value ? `/admin/reviews?status=${tab.value}` : "/admin/reviews"} className={tabClasses(status === tab.value)}>
            {tab.label}
          </Link>
        ))}
      </nav>

      {reviews.results.length === 0 ? (
        <p className="border border-line p-10 text-center text-muted">No reviews here yet.</p>
      ) : (
        <ul className="space-y-4">
          {reviews.results.map((review) => (
            <li key={review.id} aria-label={`Review of ${review.product_name} by ${review.author_name}`} className="rounded-xl border border-line bg-canvas p-5 shadow-[0_1px_2px_rgb(43_38_34/0.04)]">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Stars rating={review.rating} />
                  <p className="mt-1 text-sm text-muted">
                    <Link href={`/admin/products?q=${encodeURIComponent(review.product_code)}`} className="hover:text-accent-strong">{review.product_name}</Link>
                    {" "}&middot; {review.author_name} &middot; {formatDateTime(review.created_at)}
                  </p>
                </div>
                <StatusBadge value={review.is_published ? "delivered" : "cancelled"} label={review.is_published ? "In the shop" : "Hidden"} />
              </div>
              {review.title && <p className="font-medium">{review.title}</p>}
              <p className="mb-4 whitespace-pre-line text-sm leading-relaxed">{review.body}</p>
              <div className="flex justify-end border-t border-line pt-4">
                <ReviewVisibilityButton reviewId={review.id} isPublished={review.is_published} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination basePath="/admin/reviews" query={{ status }} page={page} hasNext={reviews.next !== null} />
    </>
  );
}
