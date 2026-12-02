import { Skeleton } from "@/components/ui/Skeleton";

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <ul aria-hidden className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
      {Array.from({ length: count }, (_, index) => (
        <li key={index} className="space-y-3">
          <Skeleton className="aspect-[3/4]" />
          <Skeleton className="mx-auto h-5 w-2/3" />
          <Skeleton className="mx-auto h-4 w-1/3" />
        </li>
      ))}
    </ul>
  );
}
