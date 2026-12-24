import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { PrismaClient } from "../../packages/database/generated/prisma-client/index.js";
import { test } from "./helpers/admin-test";
import { adminBaseUrl, loginAsSeededAdmin } from "./helpers/admin-auth";

test("Published page keeps its public metadata and blocks until explicit publication", async ({
  page
}) => {
  test.setTimeout(120000);
  const url = new URL(process.env.DATABASE_URL!);
  test.skip(
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
      url.pathname !== "/taskedin_cms_dev" ||
      url.searchParams.has("host"),
    "local dev fixtures only"
  );
  const db = new PrismaClient();
  const id = randomUUID(),
    slug = "editorial-" + id;
  const single = "Single " + id.slice(0, 8);
  const empty = "Empty " + id.slice(0, 8);
  const fixtureTemplates = [randomUUID(), randomUUID()];
  try {
    const source = await db.page.findFirstOrThrow({
      where: { purpose: "HOME", status: "PUBLISHED" },
      select: {
        sourceTemplateId: true,
        widgets: {
          where: { status: "ACTIVE", blockDefinition: { key: "home.hero.homeHeroV2" } },
          take: 1
        }
      }
    });
    const { blockDefinitionId, widgetDefinitionId, contentAr, contentEn, config } =
      source.widgets[0]!;
    for (const [index, name] of [single, empty].entries()) {
      await db.template.create({
        data: {
          id: fixtureTemplates[index],
          key: slug + "-" + index,
          purpose: "STANDARD",
          status: "ACTIVE",
          nameEn: name,
          nameAr: "قالب اختبار " + index,
          ...(index === 0 && {
            sections: {
              create: {
                blockDefinitionId,
                contentAr: contentAr!,
                contentEn: contentEn!,
                config: config!
              }
            }
          })
        }
      });
    }
    await db.page.create({
      data: {
        id,
        sourceTemplateId: source.sourceTemplateId,
        purpose: "STANDARD",
        status: "PUBLISHED",
        publishedAt: new Date(),
        titleEn: "Editor fixture",
        titleAr: "صفحة اختبار",
        slugEn: slug,
        slugAr: slug,
        indexable: false,
        widgets: {
          create: {
            blockDefinitionId,
            widgetDefinitionId,
            ordering: 0,
            status: "ACTIVE",
            contentAr: contentAr!,
            contentEn: contentEn!,
            config: config!
          }
        }
      }
    });
    await loginAsSeededAdmin(page);
    const endpoint = "/cms/pages/" + id + "/editorial";
    const writes: string[] = [];
    page.on("request", (request) => {
      if (request.method() !== "GET" && request.url().includes("/cms/pages/" + id))
        writes.push(request.url());
    });
    const rows = page.locator(".visual-section-row");
    const read = () =>
      db.page.findUniqueOrThrow({
        where: { id },
        include: { widgets: true, editorialDraft: true }
      });
    await page.goto(adminBaseUrl() + "/pages/" + id);
    await expect(rows).toHaveCount(1, { timeout: 30000 });
    await page.locator("#page-title-en").fill("Editor revision");
    await rows
      .first()
      .getByRole("button", { name: /Duplicate/ })
      .click();
    await expect(rows).toHaveCount(2);
    expect(writes).toEqual([]);
    const submit = async (intent: string) => {
      const result = page.waitForResponse(
        (res) => res.request().method() === "POST" && res.url().endsWith(endpoint),
        { timeout: 20000 }
      );
      await page.locator('.page-editor-header [value="' + intent + '"]').click();
      const response = await result;
      expect(response.status(), (await response.text()).slice(0, 160)).toBe(201);
      await expect(page.locator(".page-editor-unsaved")).toHaveCount(0);
    };
    await submit("draft");
    const saved = await read();
    expect(saved.titleEn).toBe("Editor fixture");
    expect(saved.widgets).toHaveLength(1);
    expect(saved.editorialDraft?.version).toBe(1);
    await page.reload();
    await expect(rows).toHaveCount(2);
    await expect(page.locator("#page-title-en")).toHaveValue("Editor revision");
    await submit("publish");
    const published = await read();
    expect(published.titleEn).toBe("Editor revision");
    expect(published.widgets).toHaveLength(2);
    expect(published.editorialDraft).toBeNull();
    const applyTemplate = async (name: string, append = false) => {
      const prior = writes.length;
      await page.locator("#page-template").click();
      const picker = page.getByRole("dialog", { name: "Source template" });
      await picker.getByRole("searchbox").fill(name);
      await picker
        .getByRole("button", {
          name: (append ? "Append sections from " : "Replace sections with ") + name
        })
        .click();
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: append ? "Append Sections" : "Replace all Sections" })
        .click();
      await expect(page.locator(".page-editor-header [value=draft]")).toBeEnabled();
      expect(writes).toHaveLength(prior);
    };
    await applyTemplate(single, true);
    await expect(rows).toHaveCount(3);
    await submit("draft");
    expect((await read()).widgets).toHaveLength(2);
    await page.reload();
    await expect(rows).toHaveCount(3);
    await applyTemplate(single);
    await expect(rows).toHaveCount(1);
    await submit("draft");
    expect((await read()).widgets).toHaveLength(2);
    await page.reload();
    await expect(rows).toHaveCount(1);
    await submit("publish");
    const replaced = await read();
    expect(replaced.widgets).toHaveLength(1);
    expect(replaced.sourceTemplateId).toBe(fixtureTemplates[0]);
    expect(replaced.compositionMode).toBe("TEMPLATE");
    await applyTemplate(empty);
    await expect(rows).toHaveCount(0);
    await submit("draft");
    const pending = await read();
    expect(pending.widgets).toHaveLength(1);
    expect(pending.editorialDraft?.payload).toMatchObject({
      sections: [],
      replaceWith: fixtureTemplates[1]
    });
  } finally {
    await db.page.deleteMany({ where: { id, slugEn: slug } });
    await db.template.deleteMany({
      where: { id: { in: fixtureTemplates }, key: { startsWith: slug } }
    });
    await db.$disconnect();
  }
});
