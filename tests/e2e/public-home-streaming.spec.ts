import { expect, test } from "@playwright/test";

// Opt-in compatibility experiment against an isolated production Next fixture.
// The shipped CMS continues to render complete SSR without Suspense for collections.
const fixtureUrl = process.env.PUBLIC_STREAMING_FIXTURE_URL;
test.skip(!fixtureUrl, "Requires the isolated delayed-collection production fixture");

test("streamed fixture displays all eighteen ordered sections with JavaScript", async ({
  page
}) => {
  await page.goto(fixtureUrl!);
  for (let index = 1; index <= 18; index++) {
    await expect(page.locator(`[data-stream-section="${index}"]`)).toBeVisible();
  }
});

test("fixture demonstrates why collection streaming is rejected without JavaScript", async ({
  browser
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(fixtureUrl!, { waitUntil: "load" });
    await expect(page.locator('[data-stream-section="1"]')).toBeVisible();
    await expect(page.locator("[data-stream-section]")).toHaveCount(18);
    for (let index = 2; index <= 18; index++) {
      await expect(page.locator(`[data-stream-section="${index}"]`)).toBeHidden();
    }
  } finally {
    await context.close();
  }
});
