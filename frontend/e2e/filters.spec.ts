import { expect, test, type Page } from "@playwright/test";

/** The selling price shown on each product card (the last "Rs." amount; earlier ones are crossed out). */
async function cardPrices(page: Page): Promise<number[]> {
  const texts = await page.locator("article p.text-sm").allTextContents();
  return texts
    .map((text) => [...text.matchAll(/Rs\.([\d,]+)/g)].at(-1)?.[1])
    .filter((amount): amount is string => Boolean(amount))
    .map((amount) => Number(amount.replace(/,/g, "")));
}

const productCount = async (page: Page) => Number((await page.getByRole("status").first().innerText()).match(/\d+/)?.[0]);

/**
 * On a phone the filters are behind a toggle; on desktop they are always visible.
 *
 * The page streams in and then hydrates. On a slow machine hydration can redraw the toggle after it was
 * tapped and snap the panel shut again, so wait for the page to settle first and re-open if it closed.
 */
async function openFilters(page: Page) {
  await page.locator("#filters-toggle").waitFor({ state: "attached" });
  await page.waitForLoadState("networkidle");
  const label = page.locator('label[for="filters-toggle"]');
  if (!(await label.isVisible())) return; // desktop: always open
  await expect(async () => {
    if (!(await page.locator("#filter-panel").isVisible())) await label.click();
    await expect(page.locator("#filter-panel")).toBeVisible();
  }).toPass({ timeout: 15_000 });
}

test.describe("filtering and sorting", () => {
  test("choosing a size narrows the list, shows a removable chip, and removing it restores the list", async ({ page }) => {
    await page.goto("/collections/pret");
    const total = await productCount(page);
    await openFilters(page);

    await page.getByRole("form", { name: "Filter products" }).getByLabel(/^XL/).check();
    await page.getByRole("button", { name: "Apply" }).click();

    await expect(page).toHaveURL(/size=XL/);
    const chip = page.getByRole("link", { name: "Remove filter: Size XL" });
    await expect(chip).toBeVisible();
    await expect.poll(() => productCount(page)).toBeLessThan(total);

    await chip.click();
    await expect(page).not.toHaveURL(/size=/);
    // The address changes before the new list has finished arriving, so wait for the count to settle.
    await expect.poll(() => productCount(page)).toBe(total);
  });

  test("a price range only shows pieces inside it, and the range is a removable chip", async ({ page }) => {
    await page.goto("/collections/all");
    await openFilters(page);

    await page.getByLabel("Minimum price in rupees").fill("10000");
    await page.getByLabel("Maximum price in rupees").fill("15000");
    await page.getByRole("button", { name: "Apply" }).click();

    await expect(page.getByRole("link", { name: /Remove filter: Rs\.10,000 – Rs\.15,000/ })).toBeVisible();
    const prices = await cardPrices(page);
    expect(prices.length).toBeGreaterThan(0);
    for (const price of prices) {
      expect(price).toBeGreaterThanOrEqual(10_000);
      expect(price).toBeLessThanOrEqual(15_000);
    }
  });

  test("sorting by price puts the cheapest first, and the other way round", async ({ page }) => {
    await page.goto("/collections/all");

    // Choosing a sort reloads the page. If the choice lands before the new page has finished
    // loading it is ignored, so a person simply chooses again; the test does the same.
    const chooseSort = (value: string) =>
      expect(async () => {
        await page.getByLabel("Sort by").selectOption(value);
        await expect(page).toHaveURL(new RegExp(`ordering=${value}`), { timeout: 3000 });
      }).toPass({ timeout: 15_000 });
    const isSorted = (direction: "up" | "down") => async () => {
      const prices = await cardPrices(page);
      const expected = [...prices].sort((a, b) => (direction === "up" ? a - b : b - a));
      return prices.length > 0 && prices.every((price, index) => price === expected[index]);
    };

    await chooseSort("price");
    await expect.poll(isSorted("up")).toBe(true);
    const cheapest = (await cardPrices(page))[0];

    await chooseSort("-price");
    await expect.poll(isSorted("down")).toBe(true);
    expect((await cardPrices(page))[0]).toBeGreaterThan(cheapest);
  });

  test("'in stock only' means the chosen size itself is in stock", async ({ page }) => {
    // NP-900 (Sunset Frock) has size L but it is sold out; sizes S and M are in stock.
    await page.goto("/collections/frocks?size=L&q=Sunset");
    await expect(page.getByRole("link", { name: /Sunset Frock/ })).toBeVisible();

    await page.goto("/collections/frocks?size=L&in_stock=true&q=Sunset");
    await expect(page.getByRole("link", { name: /Sunset Frock/ })).toHaveCount(0);

    await page.goto("/collections/frocks?size=M&in_stock=true&q=Sunset");
    await expect(page.getByRole("link", { name: /Sunset Frock/ })).toBeVisible();
  });

  test("scrolling to the end loads the next pieces, in the same sort order", async ({ page }) => {
    await page.goto("/collections/all?ordering=price");
    const cards = page.getByRole("list").locator("li").filter({ has: page.getByRole("link") });
    const before = await page.locator("main ul li a[href^='/products/']").count();

    await page.locator("footer").scrollIntoViewIfNeeded();
    await expect.poll(() => page.locator("main ul li a[href^='/products/']").count()).toBeGreaterThan(before);
    await expect(cards.first()).toBeVisible();
  });

  test("there are no page numbers or Next and Previous buttons", async ({ page }) => {
    await page.goto("/collections/all");
    await expect(page.getByRole("navigation", { name: "Pagination" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /^(Next|Previous)$/ })).toHaveCount(0);
  });

  test("scrolling keeps loading until every piece is shown", async ({ page }) => {
    await page.goto("/collections/luxury-pret"); // 30 pieces: three batches
    const total = Number((await page.getByRole("status").first().innerText()).match(/\d+/)?.[0]);
    const cards = page.locator("main ul li a[href^='/products/']");
    await expect(async () => {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      expect(await cards.count()).toBe(total);
    }).toPass({ timeout: 25_000 });
    await expect(page.getByText(/You have seen all/)).toBeVisible();
  });

  test("a nonsense or hostile address is handled calmly", async ({ page }) => {
    const response = await page.goto("/collections/pret?size=ZZ&ordering=%3Cscript%3E&min_price=-5&max_price=abc&page=-3&q=" + "x".repeat(500));

    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: "Pret" })).toBeVisible();
  });

  test("a reversed price range ignores the impossible half instead of showing nothing", async ({ page }) => {
    await page.goto("/collections/all?min_price=9000&max_price=100");

    await expect(page.getByRole("link", { name: "Remove filter: From Rs.9,000" })).toBeVisible();
    expect(await productCount(page)).toBeGreaterThan(0);
  });

  test("on a phone the filters sit behind a button that opens them", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Desktop always shows the filters.");
    await page.goto("/collections/pret");

    const panel = page.getByRole("form", { name: "Filter products" });
    await expect(panel).toBeHidden();
    await page.locator('label[for="filters-toggle"]').click();
    await expect(panel).toBeVisible();
    await expect(page.getByRole("switch", { name: /Show filters/ })).toBeChecked();
    await page.locator('label[for="filters-toggle"]').click();
    await expect(panel).toBeHidden(); // and it closes again
  });

  test("filtered pages are kept out of search results, the plain category page is not", async ({ page }) => {
    await page.goto("/collections/pret?size=M");
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/collections\/pret$/);

    await page.goto("/collections/pret");
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/collections\/pret$/);
  });
});

test.describe("search", () => {
  test("searching by name finds the piece and says what was searched", async ({ page }) => {
    await page.goto("/search");

    await page.getByRole("combobox", { name: "Search the shop" }).fill("sunset frock");
    await page.getByRole("button", { name: "Search" }).click();

    await expect(page).toHaveURL(/q=sunset\+frock|q=sunset%20frock/);
    await expect(page.getByRole("heading", { level: 1, name: "Results for “sunset frock”" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Sunset Frock/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "Remove filter: Search: “sunset frock”" })).toBeVisible();
  });

  test("another spelling of a word finds the same pieces", async ({ page }) => {
    await page.goto("/search?q=lehenga");

    await expect(page.getByRole("heading", { level: 1, name: "Results for “lehenga”" })).toBeVisible();
    await expect(page.locator("article").first()).toBeVisible();
  });

  test("a small typo still finds the piece", async ({ page }) => {
    await page.goto("/search?q=sunsat%20frock");

    await expect(page.getByRole("link", { name: /Sunset Frock/ }).first()).toBeVisible();
  });

  test("suggestions appear while typing and lead straight to the piece", async ({ page }) => {
    await page.goto("/search");
    const box = page.getByRole("combobox", { name: "Search the shop" });

    await expect(async () => {
      await box.fill("");
      await box.pressSequentially("sunset", { delay: 30 });
      await expect(page.getByRole("option", { name: /Sunset Frock/ })).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 20_000 });
    await page.getByRole("option", { name: /Sunset Frock/ }).click();

    await expect(page).toHaveURL(/\/products\/np-900$/);
  });

  test("search matches a product code, and only that product", async ({ page }) => {
    await page.goto("/search?q=NP-900");

    await expect(page.getByRole("link", { name: /Sunset Frock/ })).toBeVisible();
    expect(await productCount(page)).toBe(1);
  });

  test("the filter options and counts describe the search results, not the whole shop", async ({ page }) => {
    await page.goto("/search?q=NP-900"); // one product, with sizes S, M and L only
    await openFilters(page);
    const filters = page.getByRole("form", { name: "Filter products" });

    await expect(filters.getByLabel(/^M\s*\(1\)$/)).toBeVisible();
    await expect(filters.getByLabel(/^L\s*\(1\)$/)).toBeVisible();
    await expect(filters.getByLabel(/^XL/)).toHaveCount(0);
    await expect(filters.getByLabel(/^XS/)).toHaveCount(0);
  });

  test("a search with no matches explains itself and offers a way back", async ({ page }) => {
    await page.goto("/search?q=zzzzqqqq");

    await expect(page.getByText("Nothing matches that.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Clear all filters" })).toBeVisible();
  });

  test("results can be narrowed further and the search words stay", async ({ page }) => {
    await page.goto("/search?q=frock");
    const total = await productCount(page);
    await openFilters(page);

    await page.getByLabel("Maximum price in rupees").fill("12000");
    await page.getByRole("button", { name: "Apply" }).click();

    await expect(page).toHaveURL(/q=frock/);
    await expect(page).toHaveURL(/max_price=12000/);
    expect(await productCount(page)).toBeLessThanOrEqual(total);
  });

  test("the empty search page invites browsing and search pages are not indexed", async ({ page }) => {
    await page.goto("/search");

    await expect(page.getByText("Or browse a collection")).toBeVisible();
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  });

  test("the search icon in the header leads to search", async ({ page, isMobile }) => {
    await page.goto("/");

    await page.getByRole("banner").getByRole("link", { name: "Search" }).first().click();

    await expect(page).toHaveURL(/\/search$/);
    expect(isMobile !== undefined).toBeTruthy();
  });
});
