import Link from "next/link";

type PaginationProps = {
  basePath: string;
  query: Record<string, string | undefined>;
  page: number;
  hasNext: boolean;
};

/** Previous / next links that keep the current filters. */
export function Pagination({ basePath, query, page, hasNext }: PaginationProps) {
  if (page === 1 && !hasNext) return null;
  const href = (target: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...query, page: String(target) })) {
      if (value) params.set(key, value);
    }
    return `${basePath}?${params.toString()}`;
  };
  const linkClasses = "border border-line px-4 py-1.5 text-xs uppercase tracking-[0.15em] hover:border-ink";
  return (
    <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-3 text-sm">
      {page > 1 && <Link href={href(page - 1)} className={linkClasses}>Previous</Link>}
      <span className="text-muted">Page {page}</span>
      {hasNext && <Link href={href(page + 1)} className={linkClasses}>Next</Link>}
    </nav>
  );
}
