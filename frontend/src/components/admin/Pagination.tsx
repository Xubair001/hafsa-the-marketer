import { ButtonLink } from "@/components/ui/Button";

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
  return (
    <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-3 text-sm">
      {page > 1 && <ButtonLink href={href(page - 1)} variant="outline" size="sm">Previous</ButtonLink>}
      <span className="text-muted">Page {page}</span>
      {hasNext && <ButtonLink href={href(page + 1)} variant="outline" size="sm">Next</ButtonLink>}
    </nav>
  );
}
