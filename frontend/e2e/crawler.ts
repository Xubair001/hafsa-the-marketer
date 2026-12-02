import { type Page } from "@playwright/test";

export type CrawlResult = { visited: string[]; broken: string[] };

type CrawlOptions = {
  start: string[];
  /** Never visit more pages than this in total. */
  limit?: number;
  /** Visit at most this many pages that share a shape, e.g. /products/<slug> (there may be hundreds). */
  perPattern?: number;
  /** Paths to skip (for example "/logout"). */
  skip?: RegExp;
  /** Only follow links whose path matches (to stay inside one area, such as /admin). */
  within?: RegExp;
};

/** "/admin/orders/42" -> "/admin/orders/:id", "/products/silk-frock" -> "/products/:slug". */
function patternOf(path: string): string {
  const parts = path.split("/").filter(Boolean);
  // "pages" is deliberately absent: there are only a few, and every one must be visited.
  const dynamicRoots = new Set(["products", "collections", "orders"]);
  return (
    "/" +
    parts
      .map((part, index) => {
        if (/^\d+$/.test(part)) return ":id";
        if (index > 0 && dynamicRoots.has(parts[index - 1]) && parts[0] !== "admin") return ":slug";
        return part;
      })
      .join("/")
  );
}

/** Reasons a page counts as broken, or null when it is fine. */
async function problemWith(page: Page, status: number): Promise<string | null> {
  if (status >= 400) return `HTTP ${status}`;
  // Streamed "not found" pages keep status 200, so look at what the visitor actually sees.
  const notFound = await page.getByRole("heading", { name: "Page not found" }).count();
  if (notFound > 0) return "shows the 'Page not found' page";
  const crashed = await page.getByText(/Application error|Something went wrong while/i).count();
  if (crashed > 0) return "shows an error screen";
  return null;
}

/**
 * Follows every internal link from the starting pages, like a visitor clicking around, and
 * reports each page that is missing (404) or broken. Redirects to another working page are fine.
 */
export async function crawl(page: Page, options: CrawlOptions): Promise<CrawlResult> {
  const { start, limit = 150, perPattern = 4, skip = /^\/(logout|_next|api)(\/|$)/, within } = options;
  const queue = [...start];
  const queued = new Set(start);
  const patternCounts = new Map<string, number>();
  const visited: string[] = [];
  const broken: string[] = [];

  while (queue.length > 0 && visited.length < limit) {
    const path = queue.shift()!;
    const pattern = patternOf(path);
    const count = patternCounts.get(pattern) ?? 0;
    if (count >= perPattern) continue;
    patternCounts.set(pattern, count + 1);

    const response = await page.goto(path, { waitUntil: "load" });
    await page.waitForLoadState("networkidle").catch(() => undefined);
    visited.push(path);

    const problem = await problemWith(page, response?.status() ?? 0);
    if (problem) {
      broken.push(`${path}  ->  ${problem}`);
      continue;
    }

    const hrefs = await page.$$eval("a[href]", (anchors) => anchors.map((anchor) => anchor.getAttribute("href") ?? ""));
    for (const href of hrefs) {
      if (!href.startsWith("/") || href.startsWith("//")) continue; // external, mailto:, tel:, #
      const next = href.split("#")[0].split("?")[0] || "/";
      if (skip.test(next) || queued.has(next) || (within && !within.test(next))) continue;
      queued.add(next);
      queue.push(next);
    }
  }
  return { visited, broken };
}
