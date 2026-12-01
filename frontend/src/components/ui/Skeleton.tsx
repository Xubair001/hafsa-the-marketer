type SkeletonProps = { className?: string };

/** Quiet placeholder block shown while content loads. */
export function Skeleton({ className = "" }: SkeletonProps) {
  return <div aria-hidden className={`animate-pulse rounded-card bg-surface ${className}`} />;
}
