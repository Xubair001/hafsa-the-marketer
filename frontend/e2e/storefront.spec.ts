import { expect, test } from "@playwright/test";

test.describe("storefront", () => {
  test("home page shows the brand, navigation and products", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveTitle(/Hafsa/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Quietly beautiful");
    await expect(page.getByRole("heading", { name: "New in" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Rs\./ }).first()).toBeVisible();
  });

  test("a category page lists only that category and its sub-categories", async ({ page }) => {
    await page.goto("/collections/pret");

    await expect(page.getByRole("heading", { level: 1, name: "Pret" })).toBeVisible();
    await expect(page.locator("article").first()).toBeVisible(); // the list streams in after the heading
    // Throwaway products made by the admin tests (E2E-...) may be live while this runs; ignore them.
    const allCodes = await page.locator("article p.uppercase").allTextContents();
    const productCodes = allCodes.filter((code) => !code.startsWith("E2E-"));
    expect(productCodes.length).toBeGreaterThan(0);
    for (const code of productCodes) expect(code).toMatch(/^NP-/);
  });

  test("an unknown category shows the not-found page and is hidden from search engines", async ({ page }) => {
    await page.goto("/collections/does-not-exist");

    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    // Streamed responses keep a 200 status, so Next adds noindex to keep the URL out of search results.
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  });

  test("the API health endpoint is reachable through the site", async ({ request }) => {
    const response = await request.get("/api/v1/health/");

    expect(response.ok()).toBeTruthy();
    expect(await response.json()).toMatchObject({ status: "ok" });
  });

  test("pages carry the standard security headers", async ({ request }) => {
    const response = await request.get("/");

    const headers = response.headers();
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
  });
});
