import { expect, test, type Page } from "@playwright/test";

import { homeDirection, suppressUnrelatedPublicPopup } from "./helpers/public-home";
import { publishedIndexPath } from "./helpers/published-page";

async function openBlogs(page: Page, language: "ar" | "en") {
  await suppressUnrelatedPublicPopup(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(await publishedIndexPath(page, language, "blogs"));
  await expect(page.locator(".shell-menu-button")).toHaveAttribute("data-enhanced", "true");
  const article = page.locator(".blogs-index-card h3 a").first();
  await article.scrollIntoViewIfNeeded();
  return article;
}

for (const language of ["en", "ar"] as const) {
  test(
    language + " nested blog link has a hoverable, isolated preview and remains navigable",
    async ({ page }) => {
      await page.setViewportSize({ width: language === "ar" ? 390 : 1440, height: 890 });
      const link = await openBlogs(page, language);
      const href = new URL((await link.getAttribute("href"))!, page.url()).href;
      const reads: string[] = [];
      page.on("request", (request) => {
        if (request.url() === href && request.headers().accept === "text/html")
          reads.push(request.url());
      });
      await link.hover();
      const preview = page.locator('[data-link-preview][role="tooltip"]');
      await expect(preview).toHaveAttribute("data-preview-state", "ready", { timeout: 16_000 });
      await expect(preview).toBeInViewport({ ratio: 0.99 });
      await expect(preview).toHaveCSS("direction", homeDirection(language));
      await expect(preview.locator("iframe")).toHaveAttribute("sandbox", "allow-same-origin");
      const frame = preview.frameLocator("iframe");
      await expect(frame.locator("main h1").first()).toBeVisible();
      await expect(frame.locator("iframe,script,form,a[href],[data-link-preview]")).toHaveCount(0);
      await preview.hover();
      await expect(preview).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(preview).toHaveCount(0);
      await link.hover();
      await expect(preview).toHaveAttribute("data-preview-state", "ready");
      expect(reads).toHaveLength(1);
      await link.click();
      await expect(page).toHaveURL(href);
      await expect(preview).toHaveCount(0);
    }
  );
}

test("keyboard and hover preserve a rich external link without requesting the remote site", async ({
  page
}) => {
  const link = await openBlogs(page, "en");
  const requests: string[] = [];
  await page.route("https://external.example.test/**", (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  await link.evaluate((anchor) => {
    const external = document.createElement("a");
    external.href = "https://external.example.test/private?token=example";
    external.textContent = "Visit partner";
    external.setAttribute("aria-description", "Product guide");
    external.setAttribute("aria-describedby", "guide-hint");
    const hint = document.createElement("span");
    hint.id = "guide-hint";
    hint.textContent = "Separate site";
    anchor.after(external, hint);
  });
  await link.focus();
  await page.keyboard.press("Tab");
  const external = page.getByRole("link", { name: "Visit partner" });
  await expect(external).toBeFocused();
  const preview = page.locator("[data-link-preview]");
  await expect(preview).toHaveAttribute("data-preview-state", "external");
  await expect(preview).toContainText("Product guide");
  await expect(preview).toContainText("external.example.test");
  await expect(preview).not.toContainText("token");
  const id = await preview.getAttribute("id");
  await expect(external).toHaveAttribute("aria-describedby", "guide-hint " + id);
  await page.keyboard.press("Escape");
  await expect(preview).toHaveCount(0);
  await expect(external).toBeFocused();
  await expect(external).toHaveAttribute("aria-describedby", "guide-hint");
  expect(requests).toEqual([]);
});

test("switching links drops late previews and touch keeps native behavior", async ({ page }) => {
  const article = await openBlogs(page, "en");
  const preview = page.locator("[data-link-preview]");
  await article.evaluate((anchor) => {
    for (const name of ["slow", "missing"]) {
      const link = document.createElement("a");
      link.href = "/preview-test-" + name;
      link.textContent = name;
      link.style.display = "block";
      anchor.after(link);
    }
  });
  await page.route("**/preview-test-slow", async (route) => {
    await route.abort("timedout");
  });
  await page.route("**/preview-test-missing", (route) => route.fulfill({ status: 404 }));
  const slow = page.getByRole("link", { name: "slow", exact: true });
  const missing = page.getByRole("link", { name: "missing", exact: true });
  await slow.dispatchEvent("pointerover", { pointerType: "touch" });
  await page.waitForTimeout(450);
  await expect(preview).toHaveCount(0);
  await slow.hover();
  await missing.hover();
  await expect(preview).toHaveAttribute("data-preview-state", "unavailable");
  await expect(preview).toContainText("missing");
  await expect(preview.locator("iframe")).toHaveCount(0);
});
