/** Read-only stars. The whole thing is one image to a screen reader: "4.5 out of 5 stars". */
export function Stars({ rating, className = "" }: { rating: number; className?: string }) {
  const filled = Math.round(rating);
  return (
    <span role="img" aria-label={`${rating} out of 5 stars`} className={`inline-flex tracking-[0.1em] text-accent-strong ${className}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} aria-hidden className={n <= filled ? "" : "text-line"}>★</span>
      ))}
    </span>
  );
}
