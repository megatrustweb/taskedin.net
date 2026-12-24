import { BadRequestException, NotFoundException } from "@nestjs/common";
import { isFooterOnlyNavigationItem } from "@taskedin/shared-types-validation";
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
  CreateNavigationItemDto,
  UpdateNavigationItemDto,
  ReorderNavigationDto
} from "./dto/navigation.dto.js";
import { normalizeNavigationMetadata } from "./navigation-metadata.js";
import { assertNavigationDestination, assertNavigationParent } from "./navigation-policy.js";

// Covers legacy footer links and both current navigation and policy groups.
function referencesNavigation(value: unknown, id: string): boolean {
  if (!value || typeof value !== "object") return false;
  return (
    ("navigationItemId" in value && value.navigationItemId === id) ||
    Object.values(value).some((child) => referencesNavigation(child, id))
  );
}

export class NavigationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly cache: PublicReadCacheService
  ) {}

  list() {
    return this.prisma.navigationItem.findMany({ orderBy: [{ ordering: "asc" }, { id: "asc" }] });
  }

  async get(id: string) {
    const item = await this.prisma.navigationItem.findUnique({ where: { id } });
    if (!item) throw new NotFoundException("Navigation item not found.");
    return item;
  }

  async create(dto: CreateNavigationItemDto, actorId?: string) {
    const result = await structureTransaction(this.prisma, async (tx) => {
      const rows = (await tx.navigationItem.findMany()).filter(
        (row) => !isFooterOnlyNavigationItem(row)
      );
      assertNavigationParent(rows, null, dto.parentId ?? null);
      await this.validateDestination(tx, dto);
      const siblings = rows.filter((row) => row.parentId === (dto.parentId ?? null));
      const created = await tx.navigationItem.create({
        data: {
          ...dto,
          metadata:
            dto.metadata === undefined
              ? undefined
              : (normalizeNavigationMetadata(dto.metadata) as Prisma.InputJsonObject),
          ordering: dto.ordering ?? Math.max(-1, ...siblings.map((row) => row.ordering)) + 1,
          createdById: actorId,
          updatedById: actorId
        }
      });
      await this.audit.write(
        {
          actorId,
          action: "navigation.create",
          entityType: "NavigationItem",
          entityId: created.id
        },
        tx
      );
      return created;
    });
    this.cache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return result;
  }

  async update(id: string, dto: UpdateNavigationItemDto, actorId?: string) {
    const provided = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined)
    ) as UpdateNavigationItemDto;
    const result = await structureTransaction(this.prisma, async (tx) => {
      const current = requireStructureVersion(
        await tx.navigationItem.findUnique({ where: { id } }),
        dto.expectedVersion
      );
      const rows = (await tx.navigationItem.findMany()).filter(
        (row) => !isFooterOnlyNavigationItem(row)
      );
      if (isFooterOnlyNavigationItem(current)) structureConflict();
      const next = { ...current, ...provided };
      assertNavigationParent(rows, id, next.parentId ?? null);
      await this.validateDestination(tx, next);
      const { expectedVersion, metadata, ...fields } = provided;
      const parentChanged = next.parentId !== current.parentId;
      const siblings = rows.filter((row) => row.parentId === next.parentId && row.id !== id);
      const updated = await tx.navigationItem.updateMany({
        where: { id, version: expectedVersion },
        data: {
          ...fields,
          ...(parentChanged
            ? { ordering: Math.max(-1, ...siblings.map((row) => row.ordering)) + 1 }
            : {}),
          metadata:
            metadata === undefined
              ? undefined
              : (normalizeNavigationMetadata(metadata) as Prisma.InputJsonObject),
          updatedById: actorId,
          version: { increment: 1 }
        }
      });
      if (!updated.count) structureConflict();
      await this.audit.write(
        { actorId, action: "navigation.update", entityType: "NavigationItem", entityId: id },
        tx
      );
      return tx.navigationItem.findUniqueOrThrow({ where: { id } });
    });
    this.cache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return result;
  }

  async remove(id: string, expectedVersion: number, actorId?: string) {
    const result = await structureTransaction(this.prisma, async (tx) => {
      const current = requireStructureVersion(
        await tx.navigationItem.findUnique({ where: { id } }),
        expectedVersion
      );
      // Children are explicitly reparented by the editor with their own version checks.
      // Never let a concurrent child be silently detached by ON DELETE SET NULL.
      if (
        isFooterOnlyNavigationItem(current) ||
        (await tx.navigationItem.findFirst({ where: { parentId: id }, select: { id: true } }))
      )
        structureConflict();
      const sections = await tx.footerSection.findMany({
        select: { contentAr: true, contentEn: true }
      });
      const retainedForFooter = sections.some((section) => referencesNavigation(section, id));
      const where = { id, version: expectedVersion };
      const mutation = retainedForFooter
        ? await tx.navigationItem.updateMany({
            where,
            data: {
              parentId: null,
              metadata: { version: 1, presentation: "default", footerOnly: true },
              version: { increment: 1 },
              updatedById: actorId
            }
          })
        : await tx.navigationItem.deleteMany({ where });
      if (!mutation.count) structureConflict();
      await this.audit.write(
        {
          actorId,
          action: "navigation.delete",
          entityType: "NavigationItem",
          entityId: id,
          metadata: { retainedForFooter }
        },
        tx
      );
      return { id, retainedForFooter };
    });
    this.cache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return result;
  }

  async reorder(dto: ReorderNavigationDto, actorId?: string) {
    const result = await structureTransaction(this.prisma, async (tx) => {
      const rows = (await tx.navigationItem.findMany()).filter(
        (row) => !isFooterOnlyNavigationItem(row)
      );
      const first = rows.find((row) => row.id === dto.items[0]?.id);
      if (!first) throw new BadRequestException("Navigation item not found.");
      const siblings = rows.filter((row) => row.parentId === first.parentId);
      assertCompleteOrder(siblings, dto.items);
      for (const item of dto.items) {
        const updated = await tx.navigationItem.updateMany({
          where: { id: item.id, version: item.expectedVersion },
          data: { ordering: item.ordering, version: { increment: 1 }, updatedById: actorId }
        });
        if (!updated.count) structureConflict();
      }
      await this.audit.write(
        { actorId, action: "navigation.reorder", entityType: "NavigationItem" },
        tx
      );
      return (
        await tx.navigationItem.findMany({ orderBy: [{ ordering: "asc" }, { id: "asc" }] })
      ).filter((row) => !isFooterOnlyNavigationItem(row));
    });
    this.cache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return result;
  }

  private async validateDestination(
    tx: Prisma.TransactionClient,
    value: { pageId?: string | null; externalLinkId?: string | null; url?: string | null }
  ) {
    assertNavigationDestination(value);
    if (value.pageId && !(await tx.page.findUnique({ where: { id: value.pageId } })))
      throw new BadRequestException("Page not found.");
    if (
      value.externalLinkId &&
      !(await tx.externalLink.findUnique({ where: { id: value.externalLinkId } }))
    )
      throw new BadRequestException("Managed external link not found.");
  }
}
