import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import { PASSWORD, adminPost, signInAsAdmin, uniqueEmail, uniqueProductCode } from "./helpers";

async function signInAs(page: Page, email: string, next = "/admin") {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test.describe("team and activity", () => {
  test("the owner adds a staff member who sees a smaller menu and cannot reach the team", async ({ page }) => {
    const email = uniqueEmail().replace("e2e+", "e2e+team");
    await signInAsAdmin(page, "/admin/team");

    await page.getByText("+ Add a team member").click();
    const form = page.getByRole("form", { name: "Add a team member" });
    await expect(async () => {
      await form.getByLabel("Email").fill(email);
      await form.getByLabel("Full name").fill("Shop Helper");
      await form.getByLabel("Role").selectOption("staff");
      await form.getByLabel("Starting password").fill(PASSWORD);
      await form.getByRole("button", { name: "Add to the team" }).click();
      await expect(form.getByRole("status")).toContainText("Added", { timeout: 3000 });
    }).toPass({ timeout: 20_000 });
    await expect(page.getByText(email)).toBeVisible();

    // The change shows up in the activity record.
    await page.goto("/admin/activity");
    await expect(page.getByText("Added a team member").first()).toBeVisible();

    // The new staff member signs in: orders yes, team and prices no.
    await page.context().clearCookies();
    await signInAs(page, email);
    await expect(page).toHaveURL(/\/admin$/);
    const menuButton = page.getByRole("button", { name: "Open menu" });
    if (await menuButton.isVisible()) await menuButton.click(); // on a phone the menu hides behind a button
    const menu = page.getByRole("navigation", { name: "Admin" });
    await expect(menu.getByRole("link", { name: "Orders" })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Team" })).toHaveCount(0);
    await expect(menu.getByRole("link", { name: "Coupons" })).toHaveCount(0);
    // They may look at products but the controls to change them are switched off.
    await page.goto("/admin/products");
    await expect(page.getByRole("link", { name: "+ Add product" })).toHaveCount(0);
    await expect(page.getByRole("checkbox", { name: "Select all products on this page" })).toBeDisabled();
    await page.getByRole("table").getByRole("link").first().click();
    await expect(page.getByText("View only").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Save changes" })).toBeDisabled();

    await page.goto("/admin/team");
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });

  test("an owner cannot switch themselves off", async ({ page }) => {
    await signInAsAdmin(page, "/admin/team");

    await expect(page.getByText("This is you")).toBeVisible();
  });
});

test.describe("banners and pages", () => {
  test("an offer strip written in the admin shows on the home page, and can be removed", async ({ page }) => {
    const headline = `Eid sale ${randomUUID().slice(0, 6)}`;
    await signInAsAdmin(page, "/admin/banners");

    await page.getByText("+ Add a banner").click();
    const form = page.getByRole("form", { name: "Add a banner" });
    await expect(async () => {
      await form.getByLabel("Where it shows").selectOption("promo");
      await form.getByLabel("Headline").fill(headline);
      await form.getByLabel("Button label (optional)").fill("Shop now");
      await form.getByLabel("Button link").fill("/collections/all");
      await form.getByRole("button", { name: "Add banner" }).click();
      await expect(form.getByRole("status")).toContainText("Saved", { timeout: 3000 });
    }).toPass({ timeout: 20_000 });

    await expect(async () => {
      await page.goto("/");
      await expect(page.getByRole("region", { name: "Offer" }).getByText(headline)).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 20_000 });

    await page.goto("/admin/banners");
    await page.locator("summary").filter({ hasText: headline }).click();
    page.once("dialog", (dialog) => void dialog.accept());
    await page.getByRole("form", { name: `Edit ${headline}` }).getByRole("button", { name: "Remove" }).click();
    await expect(page.getByText(headline)).toHaveCount(0);
  });

  test("a banner link that is a script is refused", async ({ page }) => {
    await signInAsAdmin(page, "/admin/banners");
    await page.getByText("+ Add a banner").click();
    const form = page.getByRole("form", { name: "Add a banner" });
    await expect(async () => {
      await form.getByLabel("Headline").fill("Bad link");
      await form.getByLabel("Button link").fill("javascript:alert(1)");
      await form.getByRole("button", { name: "Add banner" }).click();
      await expect(form.getByRole("alert")).toBeVisible({ timeout: 3000 });
    }).toPass({ timeout: 20_000 });
  });

  test("an information page can be reworded and then restored", async ({ page }) => {
    const sentence = `Our promise ${randomUUID().slice(0, 8)}.`;
    await signInAsAdmin(page, "/admin/pages/shipping-policy");

    const body = page.getByLabel("Page text");
    await expect(async () => {
      const current = await body.inputValue();
      await body.fill(`${current}\n\n${sentence}`);
      await page.getByRole("button", { name: "Save page" }).click();
      await expect(page.getByRole("status")).toContainText("Saved", { timeout: 3000 });
    }).toPass({ timeout: 20_000 });

    await expect(async () => {
      await page.goto("/pages/shipping-policy");
      await expect(page.getByText(sentence)).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 20_000 });

    await page.goto("/admin/pages/shipping-policy");
    page.once("dialog", (dialog) => void dialog.accept());
    await page.getByRole("button", { name: "Go back to the original" }).click();
    await expect(async () => {
      await page.goto("/pages/shipping-policy");
      await expect(page.getByText(sentence)).toHaveCount(0, { timeout: 1000 });
    }).toPass({ timeout: 20_000 });
  });
});

test.describe("importing a catalogue", () => {
  test("a spreadsheet is checked, then imported, and the products appear as drafts", async ({ page }) => {
    const code = uniqueProductCode();
    const csv = [
      "code,name,category,size,price,original_price,stock,fabric,description,status,sku",
      `${code},Imported Frock,Frocks,S,12500,,5,Lawn,From a file,,`,
      `${code},Imported Frock,Frocks,M,12500,,8,,,,`,
    ].join("\n");
    await signInAsAdmin(page, "/admin/import");
    const form = page.getByRole("form", { name: "Import products from a file" });

    await expect(async () => {
      await form.getByLabel("CSV file").setInputFiles({ name: "products.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
      await form.getByRole("button", { name: "Check the file" }).click();
      await expect(form.getByText(/The file looks good/)).toBeVisible({ timeout: 3000 });
    }).toPass({ timeout: 20_000 });

    await form.getByRole("button", { name: "Import" }).click();
    await expect(form.getByText(/1 products added/)).toBeVisible();

    await page.goto(`/admin/products?q=${code}`);
    await expect(page.getByText("Imported Frock")).toBeVisible();
    await expect(page.getByText(/^draft$/i).first()).toBeVisible();
  });

  test("a file with a mistake saves nothing and names the row", async ({ page }) => {
    const csv = ["code,name,category,size,price", `${uniqueProductCode()},Oops,Frocks,ENORMOUS,100`].join("\n");
    await signInAsAdmin(page, "/admin/import");
    const form = page.getByRole("form", { name: "Import products from a file" });

    await expect(async () => {
      await form.getByLabel("CSV file").setInputFiles({ name: "bad.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
      await form.getByRole("button", { name: "Import" }).click();
      await expect(form.getByText(/Row 2:/)).toBeVisible({ timeout: 3000 });
    }).toPass({ timeout: 20_000 });
    await expect(form.getByText("Nothing was saved")).toBeVisible();
  });
});

test("the owner can add a manager through the API", async ({ page }) => {
  await signInAsAdmin(page);
  const team = await adminPost(page, "/admin/team/", {
    email: uniqueEmail().replace("e2e+", "e2e+api"),
    full_name: "Api Added",
    role: "manager",
    password: PASSWORD,
  });
  expect(team.staff_role).toBe("manager");
});

test.describe("redirects", () => {
  test("an old address sent to a new one takes visitors there, and an unknown address is still a 404", async ({ page }) => {
    const old = `/old-${randomUUID().slice(0, 8)}`;
    await signInAsAdmin(page, "/admin/redirects");

    await page.getByText("+ Add a redirect").click();
    const form = page.getByRole("form", { name: "Add a redirect" });
    await expect(async () => {
      await form.getByLabel("Old address", { exact: true }).fill(old);
      await form.getByLabel("New address", { exact: true }).fill("/pages/about");
      await form.getByRole("button", { name: "Add redirect" }).click();
      await expect(form.getByRole("status")).toContainText("Saved", { timeout: 3000 });
    }).toPass({ timeout: 20_000 });

    await page.goto(old);
    await expect(page).toHaveURL(/\/pages\/about$/);

    await page.goto(`/definitely-not-here-${randomUUID().slice(0, 6)}`);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();

    await page.goto("/admin/redirects");
    await page.getByRole("button", { name: `Remove redirect from ${old}` }).click();
    await expect(page.getByText(old)).toHaveCount(0);
  });
});
