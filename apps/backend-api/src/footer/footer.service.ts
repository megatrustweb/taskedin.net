import { NotFoundException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import type { AuditService } from "../audit/audit.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import {
  PUBLIC_BOOTSTRAP_CACHE_KEY,
  type PublicReadCacheService
} from "../common/cache/public-read-cache.service.js";
import {
  assertCompleteOrder,
  requireStructureVersion,
  structureConflict,
  structureTransaction
} from "../site-structure/structure-write.js";
import type {
  CreateFooterSectionDto,
  UpdateFooterSectionDto,
  ReorderFooterDto
} from "./dto/footer.dto.js";
import { assertFooterContent } from "./footer-content-policy.js";
import { assertFooterReferences } from "./footer-references.js";

export class FooterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly cache: PublicReadCacheService
  ) {}
  list() {
    return this.prisma.footerSection.findMany({ orderBy: [{ ordering: "asc" }, { id: "asc" }] });
  }

  async get(id: string) {
    const item = await this.prisma.footerSection.findUnique({ where: { id } });
    if (!item) throw new NotFoundException("Footer section not found.");
    return item;
  }

  async create(dto: CreateFooterSectionDto, actorId?: string) {
    assertFooterContent(dto.contentAr);
    assertFooterContent(dto.contentEn);
    const result = await structureTransaction(this.prisma, async (tx) => {
      await assertFooterReferences(tx, dto.contentAr);
      await assertFooterReferences(tx, dto.contentEn);
      const rows = await tx.footerSection.findMany();
      const created = await tx.footerSection.create({
        data: {
          ...dto,
          contentAr: dto.contentAr as Prisma.InputJsonObject,
          contentEn: dto.contentEn as Prisma.InputJsonObject,
          ordering: dto.ordering ?? Math.max(-1, ...rows.map((row) => row.ordering)) + 1,
          createdById: actorId,
          updatedById: actorId
        }
      });
      await this.audit.write(
        { actorId, action: "footer.create", entityType: "FooterSection", entityId: created.id },
        tx
      );
      return created;
    });
    this.cache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return result;
  }

  async update(id: string, dto: UpdateFooterSectionDto, actorId?: string) {
    const result = await structureTransaction(this.prisma, async (tx) => {
      const current = requireStructureVersion(
        await tx.footerSection.findUnique({ where: { id } }),
        dto.expectedVersion
      );
      assertFooterContent(dto.contentAr, current.contentAr);
      assertFooterContent(dto.contentEn, current.contentEn);
      await assertFooterReferences(tx, dto.contentAr, current.contentAr);
      await assertFooterReferences(tx, dto.contentEn, current.contentEn);
      const { expectedVersion, ...fields } = dto;
      const updated = await tx.footerSection.updateMany({
        where: { id, version: expectedVersion },
        data: {
          ...fields,
          contentAr: dto.contentAr as Prisma.InputJsonObject,
          contentEn: dto.contentEn as Prisma.InputJsonObject,
          version: { increment: 1 },
          updatedById: actorId
        }
      });
      if (!updated.count) structureConflict();
      await this.audit.write(
        { actorId, action: "footer.update", entityType: "FooterSection", entityId: id },
        tx
      );
      return tx.footerSection.findUniqueOrThrow({ where: { id } });
    });
    this.cache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return result;
  }

  async reorder(dto: ReorderFooterDto, actorId?: string) {
    const result = await structureTransaction(this.prisma, async (tx) => {
      const rows = await tx.footerSection.findMany();
      assertCompleteOrder(rows, dto.sections);
      for (const item of dto.sections) {
        const updated = await tx.footerSection.updateMany({
          where: { id: item.id, version: item.expectedVersion },
          data: {
            ordering: item.ordering,
            updatedById: actorId,
            version: { increment: 1 }
          }
        });
        if (!updated.count) structureConflict();
      }
      await this.audit.write(
        { actorId, action: "footer.reorder", entityType: "FooterSection" },
        tx
      );
      return tx.footerSection.findMany({ orderBy: [{ ordering: "asc" }, { id: "asc" }] });
    });
    this.cache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return result;
  }
}
