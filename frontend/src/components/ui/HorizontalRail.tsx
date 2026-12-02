"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { IconButton } from "./Button";

type HorizontalRailProps = {
  /** Names the rail for screen readers, e.g. "New in". */
  label: string;
  /** Width of each item; the default fits product cards (2 and a bit on phones, 4 on desktop). */
  itemClassName?: string;
  /** Where the arrows sit vertically, as a percentage of the rail's height. */
  arrowTop?: string;
  children: ReactNode;
};

const ChevronLeft = () => (
  <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5-7 7 7 7" /></svg>
);
const ChevronRight = () => (
  <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m9 5 7 7-7 7" /></svg>
);

/**
 * A sideways-scrolling row of cards, for curated sets (New in, Trendsetters, You may also like).
 *
 * - Phones: swipe. Cards snap into place, and the next card peeks in to show there is more.
 * - Desktop: arrow buttons appear over the row, and the mouse wheel and trackpad work as usual.
 * - Keyboard: every card is a normal link, so Tab scrolls the row to keep focus in view.
 */
export function HorizontalRail({
  label,
  itemClassName = "basis-[44%] sm:basis-[30%] lg:basis-[calc((100%-4.5rem)/4)]",
  arrowTop = "34%",
  children,
}: HorizontalRailProps) {
  const track = useRef<HTMLUListElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const measure = useCallback(() => {
    const element = track.current;
    if (!element) return;
    setAtStart(element.scrollLeft <= 4);
    setAtEnd(element.scrollLeft + element.clientWidth >= element.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [measure]);

  function scrollByPage(direction: -1 | 1) {
    const element = track.current;
    element?.scrollBy({ left: direction * element.clientWidth * 0.85, behavior: "smooth" });
  }

  return (
    <div role="region" aria-label={label} className="group/rail relative">
      <ul
        ref={track}
        onScroll={measure}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-4 pb-2 scroll-pl-4 sm:-mx-6 sm:px-6 sm:scroll-pl-6 lg:mx-0 lg:gap-6 lg:px-0 lg:scroll-pl-0"
      >
        {Children.toArray(children).map((child, index) => (
          <li
            key={index}
            className={`shrink-0 snap-start ${itemClassName}`}
          >
            {child}
          </li>
        ))}
      </ul>

      {/* Arrows only where there is a mouse: phones swipe. They disappear at either end. */}
      <div style={{ top: arrowTop }} className="pointer-events-none absolute inset-x-0 hidden -translate-y-1/2 justify-between px-2 md:flex">
        <IconButton
          appearance="overlay"
          size="lg"
          onClick={() => scrollByPage(-1)}
          aria-label={`Previous items in ${label}`}
          className={`pointer-events-auto transition-opacity ${atStart ? "invisible opacity-0" : "opacity-100"}`}
        >
          <ChevronLeft />
        </IconButton>
        <IconButton
          appearance="overlay"
          size="lg"
          onClick={() => scrollByPage(1)}
          aria-label={`Next items in ${label}`}
          className={`pointer-events-auto transition-opacity ${atEnd ? "invisible opacity-0" : "opacity-100"}`}
        >
          <ChevronRight />
        </IconButton>
      </div>
    </div>
  );
}
