import { expect, test } from "@playwright/test";

import { crawl } from "./crawler";
import { signInAsAdmin } from "./helpers";

// Walking the whole site is slow and the result does not depend on screen size.
test.describe("no dead links", () => {
  test.skip(({ isMobile }) => isMobile, "Crawled once, at desktop size.");
  test.setTimeout(300_000);

  test("every page a visitor can reach from the shop works", async ({ page }) => {
    const { visited, broken } = await crawl(page, { start: ["/", "/search", "/cart", "/login", "/register"], limit: 120 });

    expect(broken, `Broken pages found (visited ${visited.length}):\n${broken.join("\n")}`).toEqual([]);
    expect(visited.length).toBeGreaterThan(15); // the crawl really did walk the site
  });

  test("every page in the admin area works", async ({ page }) => {
    await signInAsAdmin(page);

    const { visited, broken } = await crawl(page, { start: ["/admin"], limit: 60, perPattern: 3 });

    expect(broken, `Broken admin pages found (visited ${visited.length}):\n${broken.join("\n")}`).toEqual([]);
    expect(visited.length).toBeGreaterThan(6);
  });
});
