import type { ReactNode } from "react";

type FiltersDisclosureProps = { activeCount: number; children: ReactNode };

/**
 * On phones the filters sit behind a toggle; on desktop they are always shown.
 *
 * The toggle is a plain checkbox styled with CSS, so it works the instant the page appears,
 * before any JavaScript has loaded. On a slow phone connection a tap on "Filters" is never ignored.
 */
export function FiltersDisclosure({ activeCount, children }: FiltersDisclosureProps) {
  return (
    <div>
      <input
        id="filters-toggle"
        type="checkbox"
        role="switch"
        aria-label={activeCount > 0 ? `Show filters (${activeCount} active)` : "Show filters"}
        className="peer sr-only"
      />
      <label
        htmlFor="filters-toggle"
        className="flex w-full cursor-pointer items-center justify-between border border-line px-4 py-3 text-xs font-medium uppercase tracking-[0.18em] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-accent-strong peer-checked:[&>span:last-child]:rotate-45 lg:hidden"
      >
        <span>Filters{activeCount > 0 && ` (${activeCount})`}</span>
        <span aria-hidden className="text-base leading-none transition-transform">+</span>
      </label>
      <div id="filter-panel" className="hidden pt-4 peer-checked:block lg:block lg:pt-0">
        {children}
      </div>
    </div>
  );
}
