import { expect, test } from "@playwright/test";

import { crawl } from "./crawler";
import { signInAsAdmin } from "./helpers";

// Walking the whole site is slow and the result does not depend on screen size.
test.describe("no dead links", () => {
  test.skip(({ isMobile }) => isMobile, "Crawled once, at desktop size.");
  test.setTimeout(300_000);

  test("every page a visitor can reach from the shop works", async ({ page }) => {
    const { visited, broken } = await crawl(page, { start: ["/", "/search", "/cart", "/login", "/register"], limit: 140 });

    expect(broken, `Broken pages found (visited ${visited.length}):\n${broken.join("\n")}`).toEqual([]);
    expect(visited.length).toBeGreaterThan(15); // the crawl really did walk the site
    // Every footer and menu destination was actually reached, not just assumed.
    for (const path of ["/pages/about", "/pages/shipping-policy", "/pages/exchange-policy", "/pages/faqs", "/pages/contact-us", "/pages/terms", "/pages/privacy", "/wishlist"]) {
      expect(visited, `${path} was never reached by following links`).toContain(path);
    }
  });

  test("every page in the admin area works", async ({ page }) => {
    await signInAsAdmin(page);

    const { visited, broken } = await crawl(page, { start: ["/admin"], limit: 60, perPattern: 3, within: /^\/admin(\/|$)/ });

    expect(broken, `Broken admin pages found (visited ${visited.length}):\n${broken.join("\n")}`).toEqual([]);
    expect(visited.length).toBeGreaterThan(6);
    expect(visited).toContain("/admin/messages");
  });
});

test.describe("phone menu", () => {
  test.skip(({ isMobile }) => !isMobile, "The menu drawer only exists on phones.");

  test("every link in the phone menu works", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    const menu = page.getByRole("dialog", { name: "Main menu" });
    const hrefs = await menu.locator("a[href]").evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute("href") ?? ""));

    for (const must of ["/wishlist", "/account", "/search", "/pages/contact-us"]) expect(hrefs).toContain(must);
    const broken: string[] = [];
    for (const href of new Set(hrefs)) {
      const response = await page.goto(href, { waitUntil: "load" });
      await page.waitForLoadState("networkidle").catch(() => undefined); // let the page settle before the next one
      const softNotFound = await page.getByRole("heading", { name: "Page not found" }).count();
      if ((response?.status() ?? 0) >= 400 || softNotFound) broken.push(href);
    }
    expect(broken).toEqual([]);
  });
});

test.describe("phone menu appearance", () => {
  test.skip(({ isMobile }) => !isMobile, "The menu drawer only exists on phones.");

  test("the menu fills the screen and every entry can be seen and tapped", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    const menu = page.getByRole("dialog", { name: "Main menu" });
    const viewport = page.viewportSize()!;

    // A menu squeezed into the header strip would be only ~100px tall.
    const box = await menu.boundingBox();
    expect(box!.height).toBeGreaterThan(viewport.height * 0.9);

    for (const name of ["Unstitched", "Pret", "Luxury Pret", "Daily Wear", "Search", "Wishlist", "My account", "Contact us"]) {
      await expect(menu.getByRole("link", { name, exact: true }), `"${name}" is not visible in the menu`).toBeInViewport();
    }

    await menu.getByRole("link", { name: "My account", exact: true }).click();
    await expect(page).toHaveURL(/\/(login|account)/);
    await expect(menu).toHaveCount(0); // the menu closed itself
  });

  test("the menu closes with the X button, with Escape, and by tapping outside it", async ({ page }) => {
    await page.goto("/");
    const menu = page.getByRole("dialog", { name: "Main menu" });
    const open = () => page.getByRole("button", { name: "Open menu" }).click();

    await open();
    await expect(menu).toBeVisible();
    await menu.getByRole("navigation").getByRole("button", { name: "Close menu" }).click();
    await expect(menu).toHaveCount(0);

    await open();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);

    await open();
    const { width } = page.viewportSize()!;
    await page.mouse.click(width - 6, 300); // the dimmed strip to the right of the menu
    await expect(menu).toHaveCount(0);
  });
});
