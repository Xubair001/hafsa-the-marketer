/** Classes for the filter "tabs" above admin lists (All / Pending / ...). Shared so they all match. */
export const tabClasses = (active: boolean) =>
  `whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition-colors duration-200 ${
    active ? "border-ink bg-ink text-canvas" : "border-line bg-canvas hover:border-ink hover:bg-surface"
  }`;
