import { randomUUID } from "node:crypto";
import { expect, type Locator } from "@playwright/test";
import { PrismaClient } from "../../packages/database/generated/prisma-client/index.js";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";
import { setAdminLocale } from "./helpers/admin-localization";
import { test } from "./helpers/admin-test";

test("section history round trips with server versions in a temporary page and template", async ({
  page
}) => {
  test.setTimeout(160_000);
  page.setDefaultTimeout(14000);
  const hosts = ["localhost", "127.0.0.1", "[::1]"];
  test.skip(
    !process.env.DATABASE_URL || !hosts.includes(new URL(adminBaseUrl()).hostname),
    "local authoring only"
  );
  const url = new URL(process.env.DATABASE_URL!);
  test.skip(
    ![...hosts, "postgres"].includes(url.hostname) || url.searchParams.has("host"),
    "isolated development DB required"
  );
  const db = new PrismaClient();
  const key = "history" + randomUUID().replaceAll("-", "");
  const content = { contentEn: { html: "<p>Original</p>" }, contentAr: { html: "<p>الأصل</p>" } };
  try {
    const block = await db.blockDefinition.findFirstOrThrow({
      where: { status: "ACTIVE", widgetDefinition: { key: "blog_post_content" } },
      select: { id: true, widgetDefinitionId: true }
    });
    const section = { blockDefinitionId: block.id, ...content, ordering: 0 };
    const template = await db.template.create({
      data: {
        key,
        nameEn: "QA " + key,
        nameAr: "تجربة " + key,
        purpose: "STANDARD",
        sections: { create: [section] }
      }
    });
    const draft = await db.page.create({
      data: {
        slugEn: key,
        slugAr: key,
        titleEn: "QA " + key,
        titleAr: "تجربة " + key,
        purpose: "STANDARD",
        sourceTemplateId: template.id,
        widgets: { create: [{ ...section, widgetDefinitionId: block.widgetDefinitionId }] }
      }
    });
    await loginAsSeededAdmin(page);
    await setAdminLocale(page, "en");
    const undo = page.locator("[data-history-action=undo]:visible").first();
    const redo = page.locator("[data-history-action=redo]:visible").first();
    const rows = page.locator(".visual-section-row:not([aria-hidden=true])");
    const back = page.getByRole("button", { name: "Back to Sections" });
    const field = page.locator("#widget-html-en");
    async function localHistory(button: Locator, count: number) {
      await expect(button).toBeEnabled();
      await button.click();
      await expect(rows).toHaveCount(count);
    }
    async function removeLast() {
      await rows.last().getByRole("button", { name: "Delete Section" }).click();
      await page.getByRole("alertdialog").getByRole("button", { name: "Delete Section" }).click();
      await expect(rows).toHaveCount(1);
    }

    for (const path of ["/pages/" + draft.id, "/pages/templates/" + template.id]) {
      const editingPage = path === "/pages/" + draft.id;
      const endpoint = editingPage
        ? "/cms/pages/" + draft.id + "/editorial"
        : "/cms/templates/" + template.id + "/editorial";
      const save = page
        .locator(editingPage ? ".page-editor-header" : ".template-metadata-actions")
        .getByRole("button", { name: "Save as draft", exact: true });

      // The draft Page stores changes directly. An active Template keeps a separate working copy.
      async function persisted(revision: number, count: number) {
        const owner = editingPage
          ? await db.page.findUniqueOrThrow({
              where: { id: draft.id },
              select: {
                version: true,
                status: true,
                editorialDraft: true,
                widgets: { orderBy: { ordering: "asc" } }
              }
            })
          : await db.template.findUniqueOrThrow({
              where: { id: template.id },
              select: {
                version: true,
                status: true,
                editorialDraft: true,
                sections: { orderBy: { ordering: "asc" } }
              }
            });
        if ("widgets" in owner) {
          expect(owner.status).toBe("DRAFT");
          expect(owner.version).toBe(draft.version + revision);
          expect(owner.editorialDraft).toBeNull();
          expect(owner.widgets).toHaveLength(count);
          expect(owner.widgets[0]?.contentEn).toMatchObject(content.contentEn);
          if (count === 2) {
            expect(owner.widgets[1]?.contentEn).toMatchObject({
              html: expect.stringContaining("Draft body")
            });
          }
          return;
        }
        expect(owner.status).toBe("ACTIVE");
        expect(owner.version).toBe(template.version);
        expect(owner.sections).toHaveLength(1);
        expect(owner.sections[0]?.contentEn).toMatchObject(content.contentEn);
        if (revision === 0) {
          expect(owner.editorialDraft).toBeNull();
          return;
        }
        expect(owner.editorialDraft).toMatchObject({
          ownerVersion: template.version,
          version: revision,
          payload: {
            intent: "draft",
            sections:
              count === 2
                ? [
                    expect.any(Object),
                    { value: { contentEn: { html: expect.stringContaining("Draft body") } } }
                  ]
                : [expect.any(Object)]
          }
        });
      }
      async function saveAndReload(revision: number, count: number) {
        await expect(save).toBeEnabled();
        const pending = page.waitForResponse(
          (response) => response.url().endsWith(endpoint) && response.request().method() === "POST"
        );
        await save.click();
        const response = await pending;
        expect(response.status()).toBe(201);
        await persisted(revision, count);
        await expect(page.getByText("Unsaved", { exact: true })).toHaveCount(0);
        await page.reload();
        await expect(rows).toHaveCount(count, { timeout: 25000 });
        await expect(undo).toBeDisabled();
      }
      await page.goto(adminBaseUrl() + path);
      await expect(rows).toHaveCount(1, { timeout: 25000 });
      await expect(undo).toBeDisabled();
      await rows.first().getByRole("button", { name: "Duplicate Section" }).click();
      await expect(rows).toHaveCount(2);
      await persisted(0, 1);
      await localHistory(undo, 1);
      await localHistory(redo, 2);
      await expect(undo).toBeEnabled();
      const first = await rows.first().getAttribute("id");
      expect(first).toBeTruthy();
      const handle = rows.first().locator(".visual-section-row__drag");
      await handle.focus();
      await handle.press("Space");
      await expect(page.locator(".visual-section-lift")).toBeVisible();
      await handle.press("ArrowDown");
      await expect(
        page.getByText("Article Body is over position 2.", { exact: true })
      ).toBeAttached();
      await handle.press("Enter");
      await expect(page.locator(".visual-section-lift")).toHaveCount(0);
      await expect(rows.last()).toHaveId(first!);
      await localHistory(undo, 2);
      await expect(rows.first()).toHaveId(first!);
      await localHistory(redo, 2);
      await expect(rows.last()).toHaveId(first!);
      await rows.last().locator(".visual-section-row__main").click();
      await expect(field).toHaveText("Original");
      await field.fill("Draft body");
      await back.click();
      await rows.first().locator(".visual-section-row__main").click();
      await expect(field).toHaveText("Original");
      await undo.click();
      await expect(field).toBeFocused();
      await redo.click();
      await expect(field).toHaveText("Draft body");
      await back.click();
      await removeLast();
      await persisted(0, 1);
      await localHistory(undo, 2);
      await rows.last().locator(".visual-section-row__main").click();
      await expect(field).toHaveText("Draft body");
      await undo.click();
      await expect(field).toHaveText("Original");
      await expect(field).toBeFocused();
      await redo.click();
      await expect(field).toHaveText("Draft body");
      await localHistory(redo, 1);
      await localHistory(undo, 2);
      await persisted(0, 1);
      await saveAndReload(1, 2);

      // Reopen the reordered body, then prove a deletion stays local until the next save.
      await rows.last().locator(".visual-section-row__main").click();
      await expect(field).toHaveText("Draft body");
      await back.click();
      await removeLast();
      await persisted(1, 2);
      await localHistory(undo, 2);
      await localHistory(redo, 1);
      await persisted(1, 2);
      await saveAndReload(2, 1);
      await rows
        .first()
        .getByRole("button", { name: /^Hide / })
        .click();
      await expect(rows.first()).toHaveClass(/is-hidden/);
      await undo.click();
      await expect(rows.first()).not.toHaveClass(/is-hidden/);
      await persisted(2, 1);
    }
  } finally {
    await db.page.deleteMany({ where: { slugEn: key, slugAr: key, status: "DRAFT" } });
    await db.template.deleteMany({ where: { key, isSystem: false } });
    await db.$disconnect();
  }
});
