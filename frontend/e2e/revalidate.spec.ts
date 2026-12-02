import { expect, test } from "@playwright/test";

test.describe("cache refresh endpoint", () => {
  test("refuses requests that do not carry the secret", async ({ request }) => {
    const withoutSecret = await request.post("/api/revalidate", { data: { tags: ["products"] } });
    const wrongSecret = await request.post("/api/revalidate", {
      data: { tags: ["products"] },
      headers: { "x-revalidate-secret": "not-the-secret" },
    });

    expect(withoutSecret.status()).toBe(401);
    expect(wrongSecret.status()).toBe(401);
  });
});
