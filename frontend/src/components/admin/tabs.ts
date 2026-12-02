/** Classes for the filter "tabs" above admin lists (All / Pending / ...). Shared so they all match. */
export const tabClasses = (active: boolean) =>
  `whitespace-nowrap border px-4 py-2 text-sm transition-colors duration-200 ${
    active ? "border-ink bg-ink text-canvas" : "border-line hover:border-ink hover:bg-surface"
  }`;
