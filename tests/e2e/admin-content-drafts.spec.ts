import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { firstRouteHref, setAdminLocale } from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

type Save = {
  draftId?: string;
  draftVersion: number;
  ownerVersion: number;
  intent: "draft" | "publish";
  feature?: { summaryEn: string };
  blog?: { excerptEn: string };
  template?: { nameEn: string };
};

// Use real preview data but never modify a seeded record or another editor's working copy.
async function interceptSaves(page: Page, endpoint: string) {
  const id = randomUUID();
  const writes: Save[] = [];
  const unexpected: string[] = [];
  let copy: { id?: string; version: number; payload?: object } = { version: 0 };
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === endpoint) {
      if (request.method() === "GET") return route.fulfill({ json: copy });
      if (request.method() === "POST") {
        const value = request.postDataJSON() as Save;
        writes.push(value);
        const { intent, draftVersion, draftId, ...payload } = value;
        copy =
          intent === "draft"
            ? { id: draftId ?? id, version: draftVersion + 1, payload }
            : { version: 0 };
        return route.fulfill({ status: 201, json: copy });
      }
    }
    if (["GET", "HEAD", "OPTIONS"].includes(request.method())) return route.continue();
    unexpected.push(request.method() + " " + path);
    return route.abort();
  });
  return { writes, unexpected, id };
}

async function publicEntry(page: Page, scope: "features" | "blogs") {
  const base = adminBaseUrl() + "/api/v1/public/";
  const response = await page.request.get(base + "bootstrap");
  expect(response.ok()).toBeTruthy();
  const { defaultLanguage, routeCatalogue } = (await response.json()) as {
    defaultLanguage: string;
    routeCatalogue: { id: string; parentId: string | null; slugEn: string }[];
  };
  const parent = routeCatalogue.find((row) => row.slugEn === scope && !row.parentId);
  const entry = routeCatalogue.find((row) => row.parentId === parent?.id);
  if (!entry) throw new Error("Missing published fixture for " + scope);
  const path = (defaultLanguage === "en" ? "" : "/en") + "/" + scope + "/" + entry.slugEn;
  const read = async () => {
    const result = await page.request.get(base + "page-by-path", { params: { path } });
    expect(result.ok()).toBeTruthy();
    const { page: published } = await result.json();
    expect(published.id).toBe(entry.id);
    return published;
  };
  return { href: "/" + scope + "/" + entry.id, read };
}

for (const scope of ["features", "blogs", "pages/templates"] as const) {
  test(
    scope + " saves and reopens a single working copy before explicit publication",
    async ({ page }) => {
      test.setTimeout(120000);
      await loginAsSeededAdmin(page);
      await setAdminLocale(page, "en");
      const published = scope === "pages/templates" ? null : await publicEntry(page, scope);
      const href =
        published?.href ??
        (await firstRouteHref(
          page,
          "/pages/templates",
          /^\/pages\/templates\/[0-9a-f-]{20,}$/i,
          30000
        ));
      if (!href) throw new Error("Missing template fixture");
      const owner = scope === "pages/templates" ? "templates" : "pages";
      const endpoint = "/api/v1/cms/" + owner + "/" + href.split("/").pop() + "/editorial";
      const { writes, unexpected, id } = await interceptSaves(page, endpoint);
      const original = await published?.read();
      await page.goto(adminBaseUrl() + href);
      const field =
        scope === "features"
          ? page.locator("#feature-card-summary-en")
          : scope === "blogs"
            ? page
                .getByRole("region", { name: "Article details and blog listing" })
                .getByRole("textbox", { name: /Excerpt/ })
            : page.locator("#template-name-en");
      const form = page.locator(
        scope === "pages/templates" ? "#template-details" : "#page-details-form"
      );
      const controls = page.locator(
        scope === "pages/templates" ? "#template-details" : ".page-editor-header"
      );
      const draft = controls.locator('button[value="draft"]');
      const publish = controls.locator('button[value="publish"]');
      const marker = "Editorial QA " + randomUUID();
      await expect(field).toBeVisible({ timeout: 30000 });
      await expect(form).toHaveCount(1);
      await field.fill(marker);
      await expect(draft).toBeEnabled();
      expect(writes).toHaveLength(0);
      await draft.click();
      await expect.poll(() => writes.length).toBe(1);
      const selection = (save: Save) =>
        scope === "features"
          ? save.feature?.summaryEn
          : scope === "blogs"
            ? save.blog?.excerptEn
            : save.template?.nameEn;
      expect(writes[0]).toMatchObject({ intent: "draft", draftVersion: 0 });
      expect(selection(writes[0]!)).toBe(marker);
      await expect(page.getByText(/Saved draft · Changes are not published/).first()).toBeVisible({
        timeout: 20000
      });
      await page.reload();
      await expect(field).toHaveValue(marker, { timeout: 30000 });
      await expect(form).toHaveCount(1);
      expect(writes).toHaveLength(1);
      if (published) {
        const current = await published.read();
        expect(current.titleEn).toBe(original.titleEn);
        expect(JSON.stringify(current)).not.toContain(marker);
      }
      await publish.click({ timeout: 10000 });
      await expect.poll(() => writes.length).toBe(2);
      expect(writes[1]).toMatchObject({
        intent: "publish",
        draftId: id,
        draftVersion: 1,
        ownerVersion: writes[0]!.ownerVersion
      });
      expect(selection(writes[1]!)).toBe(marker);
      expect(unexpected).toEqual([]);
    }
  );
}

test("creation forms offer separate draft and publish actions", async ({ page }) => {
  test.setTimeout(120000);
  await loginAsSeededAdmin(page);
  await setAdminLocale(page, "en");
  for (const route of ["/pages/new", "/features/new", "/blogs/new", "/pages/templates/new"]) {
    await page.goto(adminBaseUrl() + route);
    await expect(page.getByRole("button", { name: "Save as draft", exact: true })).toBeVisible({
      timeout: 20000
    });
    await expect(page.getByRole("button", { name: "Save and publish", exact: true })).toBeVisible();
  }
});
