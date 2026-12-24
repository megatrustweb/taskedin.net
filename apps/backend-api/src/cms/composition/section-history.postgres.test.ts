import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@taskedin/database/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AuditService } from "../../audit/audit.service.js";
import { strictValidationPipe } from "../../common/validation/strict-validation-pipe.js";
import { PrismaService } from "../../database/prisma.service.js";
import { SectionWriteValidationService } from "../shared/section-write-validation.service.js";
import { SectionHistoryDto } from "./dto/section-history.dto.js";
import { applySectionHistory } from "./section-history.js";

// Opt in only on local development. The outer transaction always rolls back, including on success.
const localTest = process.env.SECTION_HISTORY_POSTGRES_TEST === "1";
describe.skipIf(!localTest)("section history on PostgreSQL", { timeout: 20_000 }, () => {
  let db: PrismaService;
  beforeAll(() => {
    const url = new URL(process.env.DATABASE_URL!);
    if (
      process.env.APP_ENV !== "local" ||
      url.protocol !== "postgresql:" ||
      !["localhost", "127.0.0.1"].includes(url.hostname) ||
      url.port !== "5432" ||
      !/^\/taskedin(?:[_-](?:cms|local|dev|development))*$/iu.test(url.pathname) ||
      url.searchParams.has("host")
    ) {
      throw new Error("Requires the local Taskedin development database.");
    }
    db = new PrismaService({ datasourceUrl: url.href });
  });
  afterAll(async () => {
    await db?.$disconnect();
  });

  async function fixture(tx: Prisma.TransactionClient) {
    const key = randomUUID();
    const { id: templateId } = await tx.template.create({
      data: { key, nameAr: "اختبار", nameEn: "QA", purpose: "STANDARD" }
    });
    const { id: pageId } = await tx.page.create({
      data: {
        purpose: "STANDARD",
        sourceTemplateId: templateId,
        slugAr: key,
        slugEn: key,
        titleAr: "اختبار",
        titleEn: "QA"
      }
    });
    const block = await tx.blockDefinition.findFirstOrThrow({
      where: { status: "ACTIVE", widgetDefinition: { key: "blog_post_content" } },
      select: { id: true, widgetDefinitionId: true }
    });
    const data = {
      blockDefinitionId: block.id,
      contentAr: { html: "<p>عربي</p>" },
      contentEn: { html: "<p>English</p>" }
    };
    const snapshot = { ...data, config: null, status: "DRAFT" as const };
    const createPageSection = (ordering: number, sourceTemplateSectionId?: string) =>
      tx.pageWidget.create({
        data: {
          ...data,
          pageId,
          ordering,
          widgetDefinitionId: block.widgetDefinitionId,
          sourceTemplateSectionId
        }
      });
    const createTemplateSection = (ordering: number) =>
      tx.templateSection.create({ data: { ...data, templateId, ordering } });
    const client = tx as PrismaService;
    const services = {
      prisma: {
        $transaction: (run: (transaction: Prisma.TransactionClient) => Promise<unknown>) => run(tx)
      } as unknown as PrismaService,
      validation: new SectionWriteValidationService(client),
      audit: new AuditService(client)
    };
    const replay = async (ownerType: "template" | "page", dto: SectionHistoryDto) => {
      await strictValidationPipe(SectionHistoryDto).transform(dto, { type: "body" });
      const ownerId = ownerType === "page" ? pageId : templateId;
      return applySectionHistory(services, { ownerType, ownerId }, dto);
    };
    return { tx, pageId, templateId, snapshot, createPageSection, createTemplateSection, replay };
  }

  async function isolated(run: (args: Awaited<ReturnType<typeof fixture>>) => Promise<void>) {
    const rollback = new Error("Test finished");
    let id: string | undefined;
    await expect(
      db.$transaction(
        async (tx) => {
          const scenario = await fixture(tx);
          id = scenario.templateId;
          await run(scenario);
          throw rollback;
        },
        { timeout: 15000 }
      )
    ).rejects.toBe(rollback);
    expect(await db.template.findUnique({ where: { id } })).toBeNull();
  }

  it("restores a sanitized Page snapshot and preserves retained sections by identity", () =>
    isolated(async ({ tx, pageId, snapshot, createPageSection, replay }) => {
      const { id } = await createPageSection(0);
      const old = await createPageSection(1);
      const result = await replay("page", {
        expectedOwnerVersion: 1,
        sections: [
          { ...snapshot, contentEn: { html: "<p>Restored</p><script>bad()</script>" } },
          { id }
        ],
        removed: [{ id: old.id, expectedSectionVersion: 1 }]
      });
      expect(result).toMatchObject({ page: { id: pageId, version: 2, compositionMode: "CUSTOM" } });
      const first = result.sections[0]!;
      expect(first.id).not.toBe(old.id);
      expect(result.sections[1]).toEqual({ id, ordering: 1, version: 1 });
      expect(await tx.pageWidget.findUnique({ where: { id: first.id } })).toMatchObject({
        contentAr: snapshot.contentAr,
        contentEn: { html: "<p>Restored</p>" },
        status: "DRAFT",
        ordering: 0
      });
      expect(await tx.pageWidget.findUnique({ where: { id: old.id } })).toBeNull();
      const logs = await tx.auditLog.findMany({ where: { entityId: pageId } });
      expect(logs).toHaveLength(1);
      expect(JSON.stringify(logs)).not.toContain("Restored");
      await expect(
        replay("page", { expectedOwnerVersion: 1, sections: [{ id }], removed: [] })
      ).rejects.toMatchObject({ response: { code: "COMPOSITION_CONFLICT" } });
    }));

  it("swaps unique Template positions and restores required state with one revision", () =>
    isolated(async ({ tx, snapshot, createTemplateSection, replay }) => {
      const a = await createTemplateSection(0);
      const b = await createTemplateSection(1);
      const result = await replay("template", {
        expectedOwnerVersion: 1,
        sections: [{ id: b.id }, { ...snapshot, isRequired: true }, { id: a.id }],
        removed: []
      });
      expect(result).toMatchObject({ ownerVersion: 2, ownerRevision: 2 });
      expect(result.sections).toMatchObject([
        { id: b.id, ordering: 0 },
        { version: 1, ordering: 1 },
        { id: a.id, ordering: 2 }
      ]);
      expect(
        await tx.templateSection.findUnique({ where: { id: result.sections[1]!.id } })
      ).toMatchObject({ isRequired: true, status: "DRAFT" });
    }));

  it.each(["page", "template"] as const)("protects dependent data for %s", (owner) =>
    isolated(async ({ tx, createPageSection, createTemplateSection, replay }) => {
      const { id } = owner === "page" ? await createPageSection(0) : await createTemplateSection(0);
      if (owner === "page") {
        await tx.appDownloadQrMetric.create({ data: { pageWidgetId: id, totalScans: 1 } });
      } else {
        await createPageSection(0, id);
      }
      await expect(
        replay(owner, {
          expectedOwnerVersion: 1,
          sections: [],
          removed: [{ id, expectedSectionVersion: 1 }]
        })
      ).rejects.toMatchObject({ response: { code: "SECTION_HISTORY_DEPENDENCY" } });
    })
  );
});
