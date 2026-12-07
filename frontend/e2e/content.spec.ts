import { expect, test } from "@playwright/test";

import { PASSWORD, signInAsAdmin, uniqueEmail } from "./helpers";

const FOOTER_PAGES = [
  { link: "Contact us", path: "/pages/contact-us", heading: "Contact us" },
  { link: "Shipping", path: "/pages/shipping-policy", heading: "Shipping policy" },
  { link: "Exchange policy", path: "/pages/exchange-policy", heading: "Exchange policy" },
  { link: "FAQs", path: "/pages/faqs", heading: "Frequently asked questions" },
  { link: "About us", path: "/pages/about", heading: "About us" },
  { link: "Terms & conditions", path: "/pages/terms", heading: "Terms & conditions" },
  { link: "Privacy policy", path: "/pages/privacy", heading: "Privacy policy" },
];

test.describe("information pages", () => {
  for (const { link, path, heading } of FOOTER_PAGES) {
    test(`the footer link "${link}" opens a real page`, async ({ page }) => {
      // Regression: a background request for the page used to return 404 on a freshly started
      // production server, which could flash an error screen on a visitor's first click.
      const failedRequests: string[] = [];
      page.on("response", (response) => {
        if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`);
      });
      await page.goto("/");

      await page.getByRole("contentinfo").getByRole("link", { name: link, exact: true }).click();

      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      expect(failedRequests).toEqual([]);
    });
  }

  test("an unknown information page shows the not-found page", async ({ page }) => {
    const response = await page.goto("/pages/does-not-exist");

    expect(response?.status()).toBe(404); // a real 404, not just a page that looks like one
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });

  test("policy pages say what they promise and agree with the product page", async ({ page }) => {
    await page.goto("/pages/exchange-policy");
    await expect(page.getByText("within 24 hours of delivery")).toBeVisible();

    await page.goto("/pages/shipping-policy");
    await expect(page.getByText(/free on every order inside Pakistan/i)).toBeVisible();

    await page.goto("/products/np-900");
    await page.getByText("Shipping and exchange").click();
    await page.getByRole("main").getByRole("link", { name: "exchange policy" }).click();
    await expect(page).toHaveURL(/\/pages\/exchange-policy$/);
  });

  test("FAQ answers open and close", async ({ page }) => {
    await page.goto("/pages/faqs");
    const question = page.getByText("Is delivery free?");
    const answer = page.getByText("Delivery is free on every order inside Pakistan");

    await expect(answer).toBeHidden();
    await question.click();
    await expect(answer).toBeVisible();
    await question.click();
    await expect(answer).toBeHidden();
  });
});

test.describe("contact form", () => {
  test("a message is sent, thanked, and reaches the admin where it can be handled", async ({ page, context }) => {
    const text = `E2E message ${uniqueEmail().slice(4, 12)}: do you have the Sunset Frock in size M?`;
    await page.goto("/pages/contact-us");

    await page.getByLabel("Your name").fill("Test Customer");
    await page.getByLabel("Email").fill(uniqueEmail());
    await page.getByLabel("Your message").fill(text);
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Thank you, we have your message")).toBeVisible();

    await context.clearCookies();
    await signInAsAdmin(page, "/admin/messages?state=open");
    const card = page.getByRole("listitem", { name: "Message from Test Customer" }).filter({ hasText: text });
    await expect(card).toBeVisible();

    await card.getByRole("button", { name: "Mark as handled" }).click();
    await expect(card).toHaveCount(0); // gone from the "waiting" list
    await page.goto(`/admin/messages?state=resolved&q=${encodeURIComponent(text.slice(0, 20))}`);
    await expect(page.getByRole("listitem", { name: "Message from Test Customer" }).filter({ hasText: text })).toContainText("Handled by");
  });

  test("missing or invalid details are flagged next to the fields", async ({ page }) => {
    await page.goto("/pages/contact-us");

    await page.getByRole("button", { name: "Send message" }).click();

    await expect(page.getByRole("form", { name: "Contact form" }).getByRole("alert").first()).toBeVisible();
    await expect(page.getByText("Thank you, we have your message")).toHaveCount(0);
  });

  test("the hidden bot-trap field is invisible and unreachable for real visitors", async ({ page }) => {
    await page.goto("/pages/contact-us");
    const trap = page.locator('input[name="website"]');

    await expect(trap).toHaveCount(1);
    await expect(trap).toHaveAttribute("tabindex", "-1"); // keyboard users never land on it
    await expect(trap).toHaveAttribute("autocomplete", "off"); // browsers never auto-fill it
    // It sits far outside the page, so nobody can see or click it.
    const box = await trap.boundingBox();
    expect(box!.x).toBeLessThan(-1000);
  });

  test("the admin dashboard shows how many messages are waiting", async ({ page }) => {
    // The dashboard only lists what is waiting, so make sure one message is.
    await page.request.get("/api/v1/auth/csrf/");
    const csrf = (await page.context().cookies()).find((cookie) => cookie.name === "csrftoken")?.value ?? "";
    const sent = await page.request.post("/api/v1/contact/", {
      headers: { "X-CSRFToken": csrf },
      data: { name: "Test Customer", email: "e2e+dash@example.com", message: "E2E message for the dashboard count" },
    });
    expect(sent.ok()).toBeTruthy();
    await signInAsAdmin(page);

    await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible();
    await page.getByRole("link", { name: /Customer messages/ }).click();
    await expect(page).toHaveURL(/\/admin\/messages\?state=open/);
  });
});

/** Clicks the heart, retrying until the page has loaded enough for the click to count. */
async function saveToWishlist(page: import("@playwright/test").Page) {
  await expect(async () => {
    const save = page.getByRole("button", { name: "Save to wishlist" });
    if (await save.isVisible()) await save.click();
    await expect(page.getByRole("button", { name: "Saved to wishlist" })).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 20_000 });
}

test.describe("wishlist", () => {
  test("hearts save a piece, the badge counts it, the page lists it, and un-saving removes it", async ({ page, isMobile }) => {
    await page.goto("/");
    const firstCard = page.locator("article").first();
    const name = (await firstCard.getByRole("heading", { level: 3 }).innerText()).trim();

    const saveRequest = page.waitForResponse((r) => r.url().includes("/wishlist/items/") && r.request().method() === "POST");
    await firstCard.getByRole("button", { name: `Save ${name} to wishlist` }).click();
    await expect(firstCard.getByRole("button", { name: `Remove ${name} from wishlist` })).toHaveAttribute("aria-pressed", "true");
    await saveRequest;
    if (!isMobile) await expect(page.getByLabel("1 saved items")).toBeVisible();

    await page.goto("/wishlist");
    await expect(page.getByRole("heading", { level: 1, name: "Your wishlist" })).toBeVisible();
    const saved = page.locator("article").filter({ hasText: name });
    await expect(saved).toBeVisible();

    await saved.getByRole("button", { name: `Remove ${name} from wishlist` }).click();
    await expect(page.getByText("Nothing saved yet.")).toBeVisible();
  });

  test("the heart on a product page saves it and survives a reload", async ({ page }) => {
    await page.goto("/products/np-900");

    await saveToWishlist(page);

    await page.reload();
    await expect(page.getByRole("button", { name: "Saved to wishlist" })).toBeVisible();
  });

  test("two visitors never see each other's wishlist", async ({ page, browser }) => {
    await page.goto("/products/np-900");
    await saveToWishlist(page);

    const stranger = await browser.newContext();
    const strangerPage = await stranger.newPage();
    await strangerPage.goto("/products/np-900");

    await expect(strangerPage.getByRole("button", { name: "Save to wishlist" })).toBeVisible();
    await stranger.close();
  });

  test("a wishlist built as a guest follows the shopper after they create an account", async ({ page }) => {
    await page.goto("/products/np-900");
    await saveToWishlist(page);

    await page.goto("/register");
    await page.getByLabel("Email").fill(uniqueEmail());
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/account$/);

    await page.goto("/wishlist");
    await expect(page.locator("article").filter({ hasText: "Sunset Frock" })).toBeVisible();
  });

  test("an empty wishlist invites browsing", async ({ page }) => {
    await page.goto("/wishlist");

    await expect(page.getByText("Nothing saved yet.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Start browsing" })).toBeVisible();
  });
});

test.describe("address book", () => {
  async function register(page: import("@playwright/test").Page) {
    await page.goto("/register");
    await page.getByLabel("Email").fill(uniqueEmail());
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/account$/);
  }

  test("a customer can add and remove a saved address", async ({ page }) => {
    await register(page);

    await page.getByText("+ Add an address").click();
    const form = page.getByRole("form", { name: "Add an address" });
    await form.getByLabel("Full name").fill("Home Address");
    await form.getByLabel("Mobile number").fill("+923001234567");
    await form.getByLabel("Address", { exact: true }).fill("12 Garden Road");
    await form.getByLabel("City", { exact: true }).fill("Faisalabad");
    await form.getByRole("button", { name: "Save address" }).click();

    await expect(page.getByText("12 Garden Road, Faisalabad")).toBeVisible();
    await expect(page.getByText("Default")).toBeVisible(); // the first address is the default

    await page.getByRole("button", { name: /Remove address for Home Address/ }).click();
    await expect(page.getByText("No saved addresses yet.")).toBeVisible();
  });

  test("checkout can save the address for next time", async ({ page }) => {
    await register(page);
    await page.goto("/products/np-900");
    await page.getByRole("button", { name: "Add to bag" }).click();
    await expect(page.getByText("Added to your bag.")).toBeVisible();
    await page.goto("/checkout");

    await page.getByLabel("Mobile number").fill("+923001234567");
    await page.getByLabel("Full name").fill("Checkout Saver");
    await page.getByLabel("Address", { exact: true }).fill("77 Mall Road");
    await page.getByLabel("City", { exact: true }).fill("Lahore");
    await expect(page.getByLabel("Save this address for next time")).toBeChecked();
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page).toHaveURL(/\/orders\//);

    await page.goto("/account");
    await expect(page.getByText("77 Mall Road, Lahore")).toBeVisible();
  });
});
