"use client";

import { useState, type ReactNode } from "react";

type FiltersDisclosureProps = { activeCount: number; children: ReactNode };

/** On phones the filters sit behind a button; on desktop they are always shown. */
export function FiltersDisclosure({ activeCount, children }: FiltersDisclosureProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-controls="filter-panel"
        className="flex w-full items-center justify-between border border-line px-4 py-3 text-xs font-medium uppercase tracking-[0.18em] lg:hidden"
      >
        <span>Filters{activeCount > 0 && ` (${activeCount})`}</span>
        <span aria-hidden>{isOpen ? "−" : "+"}</span>
      </button>
      <div id="filter-panel" className={`${isOpen ? "block" : "hidden"} pt-4 lg:block lg:pt-0`}>
        {children}
      </div>
    </div>
  );
}
