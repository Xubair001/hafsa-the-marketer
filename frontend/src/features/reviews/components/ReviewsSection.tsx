import { getReviews } from "../api/get-reviews";
import { ReviewForm } from "./ReviewForm";
import { Stars } from "./Stars";

const dateFormatter = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" });

/** Star summary, the newest reviews and the form (shown only to people who may write one). */
export async function ReviewsSection({ slug }: { slug: string }) {
  const { results, summary, count } = await getReviews(slug);

  return (
    <section id="reviews" aria-labelledby="reviews-heading" className="mt-20 border-t border-line pt-12">
      <h2 id="reviews-heading" className="mb-6 text-3xl">Reviews</h2>
      {summary.count > 0 && summary.average !== null ? (
        <div className="mb-8 flex flex-wrap items-center gap-6">
          <p className="text-5xl">{summary.average.toFixed(1)}</p>
          <div>
            <Stars rating={summary.average} className="text-xl" />
            <p className="mt-1 text-sm text-muted">Based on {summary.count} {summary.count === 1 ? "review" : "reviews"}</p>
          </div>
          <dl className="space-y-1 text-xs text-muted">
            {[5, 4, 3, 2, 1].map((stars) => (
              <div key={stars} className="flex items-center gap-2">
                <dt className="w-10">{stars} star</dt>
                <dd className="h-1.5 w-32 bg-line" aria-label={`${summary.distribution[String(stars)] ?? 0} reviews`}>
                  <span className="block h-full bg-accent-strong" style={{ width: `${((summary.distribution[String(stars)] ?? 0) / summary.count) * 100}%` }} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <p className="mb-8 text-sm text-muted">No reviews yet.</p>
      )}

      {results.length > 0 && (
        <ul className="mb-10 divide-y divide-line border-y border-line">
          {results.map((review) => (
            <li key={review.id} className="py-5">
              <Stars rating={review.rating} />
              {review.title && <p className="mt-1 font-medium">{review.title}</p>}
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{review.body}</p>
              <p className="mt-2 text-xs text-muted">
                {review.author_name} &middot; Verified buyer &middot; {dateFormatter.format(new Date(review.created_at))}
              </p>
            </li>
          ))}
        </ul>
      )}
      {count > results.length && <p className="mb-8 text-xs text-muted">Showing the {results.length} newest reviews.</p>}

      <ReviewForm slug={slug} />
    </section>
  );
}
