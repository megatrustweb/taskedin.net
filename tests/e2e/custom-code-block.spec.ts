import {
  expect,
  request as playwrightRequest,
  type APIRequestContext,
  type FrameLocator,
  type Page
} from "@playwright/test";
import { test } from "./helpers/admin-test";

import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import {
  createCustomCodeFixture,
  customCodeSource,
  rawCmsRequest,
  type CustomCodeFixture
} from "./helpers/custom-code-block";
import { backendPublicApiUrl, isolationProbeScript } from "./helpers/custom-code-probes";
import { PrismaClient } from "../../packages/database/generated/prisma-client/index.js";

let apiRequest: APIRequestContext;
let fixture: CustomCodeFixture;

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  apiRequest = await playwrightRequest.newContext();
});

test.beforeEach(async () => {
  const testInfo = test.info();
  fixture = await createCustomCodeFixture(
    apiRequest,
    `functional-${testInfo.project.name}-${testInfo.title}`
  );
  await fixture.publish();
});

test.afterEach(async () => {
  await fixture?.cleanup();
});

test.afterAll(async () => {
  await apiRequest?.dispose();
});

test("discovers the global Block and authors bilingual source with manual JavaScript preview", async ({
  page
}) => {
  test.setTimeout(180_000);
  await fixture.unpublish();
  await loginAsSeededAdmin(page);

  await page.evaluate(() => window.localStorage.setItem("taskedin.admin.blocks.view", "table"));
  await page.goto(`${adminBaseUrl()}/pages/blocks`);
  const search = page.getByRole("searchbox", { name: "Search" });
  await search.fill("Code Embed");
  await search.press("Enter");
  await expect(page.getByText("Code Embed", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Grid view" }).click();
  const blockCard = page.locator(".blocks-grid-card").filter({
    hasText: "Code Embed"
  });
  const thumbnail = blockCard
    .frameLocator("iframe.block-preview-thumbnail__frame")
    .locator('[data-custom-code-thumbnail="true"]');
  await expect(thumbnail).toBeVisible();
  await expect(
    blockCard.frameLocator("iframe.block-preview-thumbnail__frame").locator("iframe")
  ).toHaveCount(0);

  await page.goto(`${adminBaseUrl()}/pages/${fixture.page.id}`);
  await expect(page.getByRole("heading", { name: fixture.page.titleEn })).toBeVisible();
  const sectionRow = page.locator(".visual-section-row").filter({
    hasText: "Code Embed"
  });
  await expect(sectionRow).toHaveCount(1);
  await sectionRow.locator(".visual-section-row__main").click();
  await expect(
    page.getByText("Custom HTML / CSS / JavaScript", { exact: true }).first()
  ).toBeVisible();

  const englishTitle = `English E2E frame ${fixture.namespace}`;
  const englishHtml = `<section class="e2e-custom-card" data-language="en"><h2>Edited English ${fixture.namespace}</h2><p id="custom-copy">English preserved</p><p id="js-marker">JavaScript stopped</p></section>`;
  await page.getByRole("textbox", { name: "Frame title in English" }).fill(englishTitle);
  await codeEditor(page, "English HTML source").fill(englishHtml);

  await page.getByRole("button", { name: "Switch custom code language to Arabic" }).click();
  const arabicTitle = `إطار عربي ${fixture.namespace}`;
  const arabicHtml = `<section class="e2e-custom-card" data-language="ar"><h2>محتوى عربي ${fixture.namespace}</h2><p id="custom-copy">تم حفظ العربية</p><p id="js-marker">JavaScript stopped</p></section>`;
  await page.getByRole("textbox", { name: "Frame title in Arabic" }).fill(arabicTitle);
  await codeEditor(page, "Arabic HTML source").fill(arabicHtml);
  await page.getByRole("button", { name: "Switch custom code language to English" }).click();
  await expect(codeEditor(page, "English HTML source")).toHaveText(englishHtml);

  await page.getByRole("tab", { name: "CSS" }).click();
  const css = ".e2e-custom-card{background:rgb(240,250,248);color:rgb(16,65,58);padding:24px}";
  await codeEditor(page, "Shared CSS source").fill(css);
  await page.getByRole("tab", { name: "JavaScript" }).click();
  const javascript =
    'document.getElementById("js-marker").textContent="JavaScript running";console.log("admin-preview-running");';
  await codeEditor(page, "Shared JavaScript source").fill(javascript);
  const enable = page.getByRole("checkbox", {
    name: "Enable JavaScript for saved/public rendering"
  });
  await expect(enable).toBeChecked();
  await expect(page.getByText("Not running", { exact: true })).toBeVisible();

  const preview = protectedPreview(page);
  await expect(preview.locator("#js-marker")).toHaveText("JavaScript stopped");
  await page.getByRole("button", { name: "Run preview" }).click();
  await expect(page.getByText("Running", { exact: true })).toBeVisible();
  await expect(preview.locator("#js-marker")).toHaveText("JavaScript running");
  await expect(
    page.getByLabel("Preview diagnostics").getByText("[log] admin-preview-running", {
      exact: true
    })
  ).toBeVisible();

  await page.getByRole("tab", { name: "HTML" }).click();
  await codeEditor(page, "English HTML source").fill(
    englishHtml.replace("English preserved", "Edit invalidates JavaScript")
  );
  await expect(page.getByText("Not running", { exact: true })).toBeVisible();
  await expect(preview.locator("#js-marker")).toHaveText("JavaScript stopped");

  await page.getByRole("tab", { name: "JavaScript" }).click();
  await page.getByRole("button", { name: "Run preview" }).click();
  await expect(preview.locator("#js-marker")).toHaveText("JavaScript running");
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(preview.locator("#js-marker")).toHaveText("JavaScript stopped");
  await page.getByRole("button", { name: "Run preview" }).click();
  await page.getByRole("button", { name: "Reload" }).click();
  await expect(preview.locator("#js-marker")).toHaveText("JavaScript running");

  await page.getByRole("tab", { name: "HTML" }).click();
  await codeEditor(page, "English HTML source").fill("<p>Temporary reset value</p>");
  await page.getByRole("tab", { name: "JavaScript" }).click();
  await page.getByRole("button", { name: "Reset to saved" }).click();
  await page.getByRole("tab", { name: "HTML" }).click();
  await expect(codeEditor(page, "English HTML source")).toHaveText(fixture.source.contentEn.html);

  await page.getByRole("textbox", { name: "Frame title in English" }).fill(englishTitle);
  await codeEditor(page, "English HTML source").fill(englishHtml);
  await page.getByRole("button", { name: "Switch custom code language to Arabic" }).click();
  await page.getByRole("textbox", { name: "Frame title in Arabic" }).fill(arabicTitle);
  await codeEditor(page, "Arabic HTML source").fill(arabicHtml);
  await page.getByRole("button", { name: "Switch custom code language to English" }).click();
  await page.getByRole("tab", { name: "CSS" }).click();
  await codeEditor(page, "Shared CSS source").fill(css);
  await page.getByRole("tab", { name: "JavaScript" }).click();
  await codeEditor(page, "Shared JavaScript source").fill(javascript);
  await page.locator(".page-editor-header").getByRole("button", { name: "Save as draft" }).click();
  await expect(page.getByText("Unsaved", { exact: true })).toHaveCount(0);

  const persisted = await fixture.refresh();
  expect(fixture.section.contentEn.html).toBe(englishHtml);
  expect(fixture.section.contentAr.html).toBe(arabicHtml);
  expect(fixture.section.contentEn.frameTitle).toBe(englishTitle);
  expect(fixture.section.contentAr.frameTitle).toBe(arabicTitle);
  expect(fixture.section.config.css).toBe(css);
  expect(fixture.section.config.javascript).toBe(javascript);
  expect(persisted.id).toBe(fixture.page.id);

  await page
    .locator(".page-editor-header")
    .getByRole("button", { name: "Save and publish" })
    .click();
  await expect(page.getByText("PUBLISHED", { exact: true })).toBeVisible();
  await fixture.refresh();
  expect(fixture.page.status).toBe("PUBLISHED");

  const sourceResponse = await apiRequest.get(
    `http://localhost:${Number(process.env.PLAYWRIGHT_BACKEND_PORT ?? 4100)}/api/v1/public/custom-code/${fixture.section.id}?language=en`
  );
  const sourceBody = await sourceResponse.text();
  expect(sourceResponse.status(), sourceBody).toBe(200);
  expect(sourceBody).toContain(`Edited English ${fixture.namespace}`);

  await page.goto(fixture.path.en);
  const publicFrameElement = page.locator(`iframe[title="${englishTitle}"]`);
  const publicFrameSource = await publicFrameElement.getAttribute("src");
  expect(publicFrameSource).toBeTruthy();
  const frameResponse = await apiRequest.get(
    `http://localhost:${Number(process.env.PLAYWRIGHT_PUBLIC_PORT ?? 3100)}${publicFrameSource}`
  );
  const frameBody = await frameResponse.text();
  expect(frameResponse.status(), frameBody).toBe(200);
  expect(frameBody).toContain(`Edited English ${fixture.namespace}`);
  expect(frameResponse.headers()["cache-control"]).toBe("no-store, private");
  expect(frameResponse.headers()["referrer-policy"]).toBe("no-referrer");
  expect(frameResponse.headers()["x-content-type-options"]).toBe("nosniff");
  expect(frameResponse.headers()["x-robots-tag"]).toBe("noindex, nofollow, noarchive");
  expect(frameResponse.headers()["content-security-policy"]).toContain("sandbox allow-scripts");
  expect(frameResponse.headers()["content-security-policy"]).toContain("connect-src 'none'");
  await expect(publicFrameElement).toHaveAttribute("sandbox", "allow-scripts");
  await expect(publicFrameElement).toHaveAttribute("referrerpolicy", "no-referrer");
  const publicFrame = page.frameLocator(`iframe[title="${englishTitle}"]`);
  await expect(publicFrame.getByText(`Edited English ${fixture.namespace}`)).toBeVisible();
  await expect(publicFrame.locator("#js-marker")).toHaveText("JavaScript running");

  const publicPageResponse = await apiRequest.get(
    backendPublicApiUrl(`page-by-path?${new URLSearchParams({ path: fixture.path.en }).toString()}`)
  );
  expect(publicPageResponse.status()).toBe(200);
  const publicPageBody = await publicPageResponse.text();
  expect(publicPageBody).toContain(englishTitle);
  expect(publicPageBody).not.toContain(englishHtml);
  expect(publicPageBody).not.toContain(css);
  expect(publicPageBody).not.toContain(javascript);
});

test("blocks hostile capabilities inside an opaque, source-free public frame", async ({ page }) => {
  const marker = `${fixture.namespace}-isolation`;
  const source = customCodeSource(marker);
  source.contentEn.html = `<main id="isolation-results"><h2>Isolation</h2><details><summary>Capability checks</summary><p>Results for ${marker}</p></details></main>`;
  source.config.css = "#isolation-results details p{min-height:640px}";
  source.config.javascript = isolationProbeScript(
    Number(process.env.PLAYWRIGHT_PUBLIC_PORT ?? 3100)
  );
  await fixture.updateSection(source);

  const routedRequests: string[] = [];
  await page.route("**/__custom-code-sentinel/**", async (route) => {
    routedRequests.push(route.request().url());
    await route.fulfill({ body: "network unexpectedly reached", status: 200 });
  });
  const publicPageResponse = await apiRequest.get(
    backendPublicApiUrl(`page-by-path?${new URLSearchParams({ path: fixture.path.en }).toString()}`)
  );
  expect(publicPageResponse.status()).toBe(200);
  expect(await publicPageResponse.text()).toContain(source.contentEn.frameTitle);

  await page.goto(`${fixture.path.en}?e2eSectionVersion=${fixture.section.version}`);
  const frameElement = page.locator("[data-custom-code-section] iframe");
  await expect(frameElement).toHaveAttribute("title", source.contentEn.frameTitle);
  await frameElement.scrollIntoViewIfNeeded();
  const frame = page.frameLocator(`iframe[title="${source.contentEn.frameTitle}"]`);
  const results = frame.locator("#isolation-results");
  await expect(results).toHaveAttribute("data-complete", "true");
  for (const capability of [
    "storage",
    "cookie",
    "parent",
    "fetch",
    "xhr",
    "websocket",
    "eventsource",
    "worker",
    "resource",
    "popup",
    "top",
    "form",
    "download"
  ]) {
    await expect(results).toHaveAttribute(`data-${capability}`, "blocked");
  }
  await expect(results).toHaveAttribute("data-origin", "null");
  await expect(frameElement).toHaveAttribute("sandbox", "allow-scripts");
  await expect(frameElement).toHaveAttribute("referrerpolicy", "no-referrer");
  expect(routedRequests, "sandboxed capabilities reached a network route").toEqual([]);
  // The probe's normal content is shorter than the configured minimum. Its
  // spoofed resize attempts must never replace the measured clamp.
  await expect(frameElement).toHaveCSS("height", `${source.config.frame.minHeight}px`);
  await results.locator("summary").click();
  await expect
    .poll(async () => (await frameElement.boundingBox())?.height ?? 0)
    .toBeGreaterThan(640);
  await results.locator("summary").click();
  await expect(frameElement).toHaveCSS("height", `${source.config.frame.minHeight}px`);
});

test("resets a self-navigating frame without leaking a referrer or failing the Page", async ({
  page
}) => {
  const marker = `${fixture.namespace}-navigation`;
  const source = customCodeSource(marker);
  source.config.javascript = 'location.replace("/__custom-code-sentinel/self-navigation");';
  await fixture.updateSection(source);

  const requests: Array<{ referer?: string; url: string }> = [];
  await page.route("**/__custom-code-sentinel/self-navigation", async (route) => {
    requests.push({
      referer: route.request().headers().referer,
      url: route.request().url()
    });
    await route.fulfill({
      body: "<!doctype html><title>navigated</title>",
      contentType: "text/html"
    });
  });
  await page.goto(fixture.path.en);
  await expect(page.locator('[data-custom-code-unavailable="true"]')).toBeVisible({
    timeout: 10_000
  });
  await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();
  expect(requests.length).toBeLessThanOrEqual(1);
  if (requests[0]) expect(requests[0].referer).toBeUndefined();
});

test("fails closed for unavailable, hidden, and malformed published source", async ({ page }) => {
  const source = customCodeSource(`${fixture.namespace}-resilience`);
  await fixture.updateSection(source);
  await expectPublicSourceStatus(200);

  await fixture.unpublish();
  await expectPublicSourceStatus(404);
  await fixture.publish();

  await fixture.setVisible(false);
  await expectPublicSourceStatus(404);
  await fixture.setVisible(true);
  await fixture.refresh();
  expect(fixture.page.status).toBe("PUBLISHED");

  const prisma = new PrismaClient();
  try {
    await prisma.pageWidget.update({
      where: { id: fixture.section.id },
      data: { config: { version: 1, malformed: true } }
    });
    await expectPublicSourceStatus(404);
    const pageResponse = await apiRequest.get(
      backendPublicApiUrl(
        `page-by-path?${new URLSearchParams({ path: fixture.path.en }).toString()}`
      )
    );
    const pageBody = await pageResponse.text();
    expect(pageResponse.status(), pageBody).toBe(200);
    expect(pageBody).not.toContain(source.contentEn.frameTitle);
  } finally {
    await prisma.pageWidget.update({
      where: { id: fixture.section.id },
      data: { config: source.config }
    });
    await prisma.$disconnect();
    await fixture.refresh();
  }

  const diagnostic = `PUBLIC_SECRET_DIAGNOSTIC_${fixture.namespace}`;
  const failingSource = structuredClone(source);
  failingSource.config.javascript = `throw new Error(${JSON.stringify(diagnostic)});`;
  await fixture.updateSection(failingSource);
  await page.goto(fixture.path.en);
  await expect(
    page.frameLocator(`iframe[title="${failingSource.contentEn.frameTitle}"]`).getByRole("heading")
  ).toBeVisible();
  await expect(page.locator("body")).not.toContainText(diagnostic);
  await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();
});

test("caps Admin diagnostics at one hundred entries", async ({ page }) => {
  const source = customCodeSource(`${fixture.namespace}-diagnostics`);
  source.config.javascript =
    'for(let index=0;index<110;index+=1){console.log("diagnostic-"+index)}';
  await fixture.updateSection(source);

  await loginAsSeededAdmin(page);
  await page.goto(`${adminBaseUrl()}/pages/${fixture.page.id}`);
  const sectionRow = page.locator(".visual-section-row").filter({
    hasText: "Code Embed"
  });
  await sectionRow.locator(".visual-section-row__main").click();
  await page.getByRole("tab", { name: "JavaScript" }).click();
  await page.getByRole("button", { name: "Run preview" }).click();
  const diagnostics = page.getByLabel("Preview diagnostics");
  await expect(diagnostics.getByText("100 / 100 entries", { exact: true })).toBeVisible();
  await expect(diagnostics.locator("li")).toHaveCount(100);
  await expect(diagnostics).toContainText("Diagnostics truncated at the safe preview limit.");
});

test("enforces publication readiness and the three-instance Page boundary", async () => {
  const boundary = await createCustomCodeFixture(
    apiRequest,
    `boundary-${test.info().project.name}`
  );
  try {
    const original = structuredClone(boundary.source);
    const dynamicImport = structuredClone(original);
    dynamicImport.config.javascript = 'import("/__custom-code-sentinel/module")';
    const rejectedImport = await rawCmsRequest(
      apiRequest,
      "PATCH",
      `/cms/pages/${boundary.page.id}/sections/${boundary.section.id}`,
      {
        ...dynamicImport,
        expectedOwnerVersion: boundary.page.version,
        expectedVersion: boundary.section.version
      }
    );
    expect(rejectedImport.status()).toBe(400);
    expect(await rejectedImport.text()).toContain("CUSTOM_CODE_JAVASCRIPT_UNSAFE");

    const incomplete = structuredClone(original);
    incomplete.contentEn.html = "<p> </p>";
    await boundary.updateSection(incomplete);
    const rejectedPublish = await rawCmsRequest(
      apiRequest,
      "POST",
      `/cms/pages/${boundary.page.id}/publish`
    );
    expect(rejectedPublish.status()).toBe(400);
    expect(await rejectedPublish.text()).toContain("CUSTOM_CODE_CONTENT_REQUIRED");
    await boundary.updateSection(original);

    for (let count = 2; count <= 3; count += 1) {
      await boundary.refresh();
      await boundary.api("POST", `/cms/pages/${boundary.page.id}/sections`, {
        blockDefinitionId: boundary.block.id,
        expectedOwnerVersion: boundary.page.version
      });
    }
    await boundary.refresh();
    expect(
      boundary.page.sections.filter((section) => section.renderer?.key === "custom_code")
    ).toHaveLength(3);

    const fourth = await rawCmsRequest(
      apiRequest,
      "POST",
      `/cms/pages/${boundary.page.id}/sections`,
      {
        blockDefinitionId: boundary.block.id,
        expectedOwnerVersion: boundary.page.version
      }
    );
    expect(fourth.status()).toBe(400);
    expect(await fourth.text()).toContain("CUSTOM_CODE_INSTANCE_LIMIT");
  } finally {
    await boundary.cleanup();
  }
});

function codeEditor(page: Page, label: string) {
  return page.locator(`.cm-content[aria-label="${label}"]`);
}

function protectedPreview(page: Page): FrameLocator {
  return page
    .frameLocator("iframe.visual-preview-frame")
    .frameLocator('iframe[sandbox="allow-scripts"]');
}

async function expectPublicSourceStatus(status: number): Promise<void> {
  const response = await apiRequest.get(
    backendPublicApiUrl(`custom-code/${fixture.section.id}?language=en`)
  );
  expect(response.status(), await response.text()).toBe(status);
}
