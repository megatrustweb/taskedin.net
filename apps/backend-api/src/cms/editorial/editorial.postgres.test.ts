import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { AuthenticatedStaff } from "../../common/decorators/current-staff.decorator.js";
import { PublicReadCacheService } from "../../common/cache/public-read-cache.service.js";
import { strictValidationPipe } from "../../common/validation/strict-validation-pipe.js";
import { AuditService } from "../../audit/audit.service.js";
import { PrismaService } from "../../database/prisma.service.js";
import { SectionWriteValidationService } from "../shared/section-write-validation.service.js";
import { PreviewMediaService } from "../shared/preview-media.service.js";
import { PagePublicationService } from "../pages/page-publication.service.js";
import { EditorialSaveDto } from "./editorial.dto.js";
import { EditorialService } from "./editorial.service.js";

const validate = (dto: unknown) =>
  strictValidationPipe(EditorialSaveDto).transform(dto, {
    type: "body"
  }) as Promise<EditorialSaveDto>;
const base = { ownerVersion: 1, draftVersion: 0, intent: "draft" as const };
describe("editorial save boundary", () => {
  it("rejects extra fields, invalid rows and invalid intents", async () => {
    for (const patch of [
      { intent: "overwrite" },
      { template: { key: "bad" } },
      { metadata: { status: "PUBLISHED" } },
      { sections: [{ id: randomUUID(), version: 0, status: "ACTIVE" }] }
    ]) {
      await expect(validate({ ...base, ...patch })).rejects.toMatchObject({ status: 400 });
    }
  });
  it.skipIf(process.env.EDITORIAL_POSTGRES_TEST !== "1")(
    "isolates draft metadata, additions, deletion and publication with optimistic versions",
    async () => {
      const url = new URL(process.env.DATABASE_URL!);
      if (
        process.env.APP_ENV !== "local" ||
        url.protocol !== "postgresql:" ||
        !["localhost", "127.0.0.1"].includes(url.hostname) ||
        url.port !== "5432" ||
        url.pathname !== "/taskedin_cms_dev" ||
        url.searchParams.has("host")
      )
        throw new Error("Local dev only");
      const db = new PrismaService({ datasourceUrl: url.href });
      const rollback = new Error("rollback fixture");
      try {
        await db
          .$transaction(
            async (tx) => {
              const key = randomUUID().replaceAll("-", "_"),
                client = tx as PrismaService;
              const actor = {
                id: (await tx.staffUser.findFirstOrThrow()).id,
                permissions: ["pages.publish", "page_builder.write", "templates.read"]
              } as AuthenticatedStaff;
              const service = new EditorialService(
                new Proxy(client, {
                  get(target, k) {
                    return k === "$transaction"
                      ? (run: (t: typeof tx) => unknown) => run(tx)
                      : Reflect.get(target, k);
                  }
                }),
                new AuditService(client),
                new PagePublicationService(client),
                new SectionWriteValidationService(client),
                new PreviewMediaService(client),
                new PublicReadCacheService()
              );
              const template = await tx.template.create({
                data: { key, nameEn: "Original", nameAr: "اختبار", purpose: "STANDARD" }
              });
              const meta = { slugAr: key, slugEn: key, titleAr: "اختبار", titleEn: "Initial" };
              const { id } = await tx.page.create({
                data: {
                  ...meta,
                  purpose: "STANDARD",
                  sourceTemplateId: template.id,
                  status: "PUBLISHED"
                }
              });
              const block = await tx.blockDefinition.findFirstOrThrow({
                where: { status: "ACTIVE", widgetDefinition: { key: "blog_post_content" } }
              });
              const data = {
                blockDefinitionId: block.id,
                contentAr: { html: "<p>نص</p>" },
                contentEn: { html: "<p>Body</p>" },
                status: "ACTIVE" as const
              };
              const existing = await tx.pageWidget.create({
                data: {
                  ...data,
                  widgetDefinitionId: block.widgetDefinitionId,
                  ordering: 0,
                  pageId: id
                }
              });
              const owner = { ownerType: "page" as const, ownerId: id };
              const request = await validate({
                ...base,
                metadata: { ...meta, titleEn: "Future" },
                sections: [{ id: randomUUID(), version: 0, value: { ...data, config: null } }]
              });
              await expect(
                service.save(owner, request, { ...actor, permissions: [] })
              ).rejects.toMatchObject({ status: 403 });
              await service.save(owner, request, actor);
              const reread = () =>
                tx.page.findUniqueOrThrow({ where: { id }, include: { widgets: true } });
              expect(await reread()).toMatchObject({
                version: 1,
                titleEn: "Initial",
                widgets: [{ id: existing.id }]
              });
              expect(await service.read(owner)).toMatchObject({
                version: 1,
                payload: { metadata: { titleEn: "Future" } }
              });
              await expect(service.save(owner, request, actor)).rejects.toMatchObject({
                status: 409
              });
              await service.save(
                owner,
                {
                  ...request,
                  draftId: (await service.read(owner)).id,
                  draftVersion: 1,
                  intent: "publish"
                },
                actor
              );
              const published = await reread();
              expect(published).toMatchObject({
                version: 2,
                titleEn: "Future",
                status: "PUBLISHED",
                compositionMode: "CUSTOM"
              });
              expect(published.widgets).toHaveLength(1);
              expect(published.widgets[0].id).not.toBe(existing.id);
              expect(await service.read(owner)).toEqual({ version: 0 });
              const templateOwner = { ownerType: "template" as const, ownerId: template.id };
              const details = await validate({
                ...base,
                template: { key, nameAr: "اختبار", nameEn: "New", purpose: "STANDARD" }
              });
              await service.save(templateOwner, details, actor);
              expect(await tx.template.findUnique({ where: { key } })).toMatchObject({
                nameEn: "Original",
                version: 1
              });
              await service.save(
                templateOwner,
                {
                  ...details,
                  draftId: (await service.read(templateOwner)).id,
                  draftVersion: 1,
                  intent: "publish"
                },
                actor
              );
              expect(await tx.template.findUnique({ where: { key } })).toMatchObject({
                nameEn: "New",
                version: 2,
                revision: 2
              });
              await service.save(templateOwner, { ...details, ownerVersion: 2 }, actor);
              const again = await service.read(templateOwner);
              await expect(
                service.discard(templateOwner, { draftId: again.id!, draftVersion: 2 }, actor)
              ).rejects.toMatchObject({ status: 409 });
              await service.discard(templateOwner, { draftId: again.id!, draftVersion: 1 }, actor);
              expect(await service.read(templateOwner)).toEqual({ version: 0 });
              throw rollback;
            },
            { timeout: 20000 }
          )
          .catch((error) => {
            if (error !== rollback) throw error;
          });
      } finally {
        await db.$disconnect();
      }
    },
    30000
  );
});
