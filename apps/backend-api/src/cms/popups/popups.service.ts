import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException
} from "@nestjs/common";
import { popupCampaignConfigSchema } from "@taskedin/shared-types-validation";
import type { Prisma } from "@taskedin/database/client";

import { AuditService } from "../../audit/audit.service.js";
import { PrismaService } from "../../database/prisma.service.js";
import { compositionConflict, optimisticUpdate } from "../shared/optimistic-update.js";
import type {
  CheckPopupTargetConflictsDto,
  CreatePopupDto,
  DuplicatePopupDto,
  ListPopupsQueryDto,
  PopupVersionDto,
  UpdatePopupDto
} from "./dto/popups.dto.js";
import { evaluatePopupReadiness, loadPopupReadinessResources } from "./popup-readiness.js";
import { findPopupTargetConflicts } from "./popup-target-conflicts.js";
import {
  hasPublicPopupChange,
  parsePopupWrite,
  popupData,
  popupDetailInclude,
  popupWriteFromRow,
  type PopupDetail
} from "./popup-state.js";

@Injectable()
export class PopupsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async list(query: ListPopupsQueryDto) {
    const search = query.q || undefined;
    const where: Prisma.PopupCampaignWhereInput = {
      status: query.status,
      targetMode: query.targetMode,
      OR: search
        ? [
            { nameAr: { contains: search, mode: "insensitive" } },
            { nameEn: { contains: search, mode: "insensitive" } }
          ]
        : undefined
    };
    const totalItems = await this.prisma.popupCampaign.count({ where });
    const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
    const page = Math.min(query.page, totalPages);
    const primary = {
      [query.sort]: query.direction
    } as Prisma.PopupCampaignOrderByWithRelationInput;
    const items = await this.prisma.popupCampaign.findMany({
      where,
      select: {
        id: true,
        kind: true,
        nameAr: true,
        nameEn: true,
        status: true,
        targetMode: true,
        priority: true,
        delayMs: true,
        config: true,
        publicRevision: true,
        version: true,
        activatedAt: true,
        updatedAt: true,
        _count: { select: { targetPages: true } }
      },
      orderBy: [primary, { id: "asc" }],
      skip: (page - 1) * query.pageSize,
      take: query.pageSize
    });
    return {
      items: items.map(({ _count, config, ...item }) => ({
        trigger: popupCampaignConfigSchema.safeParse(config).data?.trigger,
        ...item,
        targetPageCount: _count?.targetPages ?? 0
      })),
      pagination: {
        page,
        pageSize: query.pageSize,
        totalItems,
        totalPages,
        hasPreviousPage: page > 1,
        hasNextPage: page < totalPages
      }
    };
  }

  async get(id: string) {
    const row = await this.prisma.popupCampaign.findUnique({
      where: { id },
      include: popupDetailInclude
    });
    if (!row) throw new NotFoundException("Popup campaign not found.");
    return present(row);
  }

  async checkTargetConflicts(dto: CheckPopupTargetConflictsDto) {
    return { conflicts: await findPopupTargetConflicts(this.prisma, dto) };
  }

  async create(dto: CreatePopupDto, actorId?: string) {
    const input = parsePopupWrite(dto);
    const created = await this.prisma.popupCampaign.create({
      data: {
        ...popupData(input),
        status: "DRAFT",
        publicRevision: 1,
        version: 1,
        createdById: actorId,
        updatedById: actorId,
        targetPages: input.targetPageIds.length
          ? { createMany: { data: input.targetPageIds.map((pageId) => ({ pageId })) } }
          : undefined
      }
    });
    await this.log("create", created.id, actorId, { targetMode: input.targetMode });
    return this.get(created.id);
  }

  async update(id: string, dto: UpdatePopupDto, actorId?: string) {
    const { expectedVersion, ...candidate } = dto;
    const input = parsePopupWrite(candidate);
    await this.prisma.$transaction(async (tx) => {
      const current = await requirePopup(tx, id);
      assertVersion(current, expectedVersion);
      if (current.kind !== input.kind) {
        throw lifecycleConflict(
          "POPUP_KIND_IMMUTABLE",
          "The popup type cannot be changed after creation."
        );
      }
      const currentWrite = popupWriteFromRow(current);
      if (current.status === "ACTIVE") await assertReady(tx, input);
      const publicChanged = hasPublicPopupChange(currentWrite, input);
      const updated = await tx.popupCampaign.updateMany({
        where: { id, version: expectedVersion },
        data: {
          ...popupData(input),
          updatedById: actorId,
          version: { increment: 1 },
          publicRevision: publicChanged ? { increment: 1 } : undefined
        }
      });
      if (updated.count !== 1) throw compositionConflict(id, expectedVersion);
      await tx.popupCampaignTargetPage.deleteMany({ where: { popupCampaignId: id } });
      if (input.targetPageIds.length) {
        await tx.popupCampaignTargetPage.createMany({
          data: input.targetPageIds.map((pageId) => ({ popupCampaignId: id, pageId }))
        });
      }
      await this.log(
        "update",
        id,
        actorId,
        { expectedVersion, publicRevisionChanged: publicChanged },
        tx
      );
    });
    return this.get(id);
  }

  async duplicate(id: string, dto: DuplicatePopupDto, actorId?: string) {
    const created = await this.prisma.$transaction(async (tx) => {
      const current = await requirePopup(tx, id);
      assertVersion(current, dto.expectedVersion);
      const source = popupWriteFromRow(current);
      const result = await tx.popupCampaign.create({
        data: {
          ...popupData({ ...source, nameAr: dto.nameAr, nameEn: dto.nameEn }),
          status: "DRAFT",
          publicRevision: 1,
          version: 1,
          activatedAt: null,
          createdById: actorId,
          updatedById: actorId
        }
      });
      if (source.targetPageIds.length) {
        await tx.popupCampaignTargetPage.createMany({
          data: source.targetPageIds.map((pageId) => ({ popupCampaignId: result.id, pageId }))
        });
      }
      return result;
    });
    await this.log("duplicate", created.id, actorId, {
      sourceId: id,
      expectedVersion: dto.expectedVersion
    });
    return this.get(created.id);
  }

  async activate(id: string, dto: PopupVersionDto, actorId?: string) {
    await this.prisma.$transaction(async (tx) => {
      const lockedCurrent = await requirePopup(tx, id);
      assertVersion(lockedCurrent, dto.expectedVersion);
      if (lockedCurrent.status === "ACTIVE") {
        throw lifecycleConflict("POPUP_ALREADY_ACTIVE", "The popup campaign is already active.");
      }
      const input = popupWriteFromRow(lockedCurrent);
      await assertReady(tx, input);
      const activated = await tx.popupCampaign.updateMany({
        where: { id, version: dto.expectedVersion },
        data: {
          status: "ACTIVE",
          activatedAt: lockedCurrent.activatedAt ? undefined : new Date(),
          updatedById: actorId,
          version: { increment: 1 }
        }
      });
      if (activated.count !== 1) throw compositionConflict(id, dto.expectedVersion);
      await this.log("activate", id, actorId, { expectedVersion: dto.expectedVersion }, tx);
    });
    return this.get(id);
  }

  async deactivate(id: string, dto: PopupVersionDto, actorId?: string) {
    const current = await this.requirePopup(id);
    assertVersion(current, dto.expectedVersion);
    if (current.status !== "ACTIVE")
      throw lifecycleConflict("POPUP_NOT_ACTIVE", "Only an active popup can be deactivated.");
    const result = await this.mutate(id, dto.expectedVersion, {
      status: "DRAFT",
      updatedById: actorId
    });
    await this.log("deactivate", id, actorId, { expectedVersion: dto.expectedVersion });
    return result;
  }

  async archive(id: string, dto: PopupVersionDto, actorId?: string) {
    const current = await this.requirePopup(id);
    assertVersion(current, dto.expectedVersion);
    if (current.status === "ARCHIVED")
      throw lifecycleConflict("POPUP_ALREADY_ARCHIVED", "The popup campaign is already archived.");
    const result = await this.mutate(id, dto.expectedVersion, {
      status: "ARCHIVED",
      updatedById: actorId
    });
    await this.log("archive", id, actorId, { expectedVersion: dto.expectedVersion });
    return result;
  }

  async resetDismissal(id: string, dto: PopupVersionDto, actorId?: string) {
    await this.requirePopup(id);
    const result = await this.mutate(id, dto.expectedVersion, {
      publicRevision: { increment: 1 },
      updatedById: actorId
    });
    await this.log("reset_dismissal", id, actorId, { expectedVersion: dto.expectedVersion });
    return result;
  }

  async remove(id: string, expectedVersion: number, actorId?: string) {
    await this.prisma.$transaction(async (tx) => {
      const current = await requirePopup(tx, id);
      assertVersion(current, expectedVersion);
      if (
        current.status === "ACTIVE" ||
        (current.status === "DRAFT" && current.activatedAt !== null)
      ) {
        throw lifecycleConflict(
          "POPUP_DELETE_FORBIDDEN",
          "Only an archived popup or a never-activated draft popup can be deleted."
        );
      }
      await this.log("delete", id, actorId, { expectedVersion }, tx);
      const deleted = await tx.popupCampaign.deleteMany({
        where: { id, version: expectedVersion }
      });
      if (deleted.count !== 1) throw compositionConflict(id, expectedVersion);
    });
    return { deleted: true, id };
  }

  private async requirePopup(id: string) {
    return requirePopup(this.prisma, id);
  }

  private mutate(
    id: string,
    expectedVersion: number,
    data: Prisma.PopupCampaignUncheckedUpdateManyInput
  ) {
    return optimisticUpdate({
      id,
      expectedVersion,
      data,
      updateMany: (args) => this.prisma.popupCampaign.updateMany(args),
      reload: (popupId) => this.get(popupId)
    });
  }

  private log(
    action: string,
    entityId: string,
    actorId: string | undefined,
    metadata: Record<string, unknown>,
    client?: Pick<Prisma.TransactionClient, "auditLog">
  ) {
    return this.audit.write(
      {
        actorId,
        action: `popup.${action}`,
        entityType: "PopupCampaign",
        entityId,
        metadata
      },
      client
    );
  }
}

type PopupDb = Pick<Prisma.TransactionClient, "popupCampaign">;

async function requirePopup(client: PopupDb, id: string): Promise<PopupDetail> {
  const row = await client.popupCampaign.findUnique({ where: { id }, include: popupDetailInclude });
  if (!row) throw new NotFoundException("Popup campaign not found.");
  return row;
}

function assertVersion(row: { id: string; version: number }, expectedVersion: number) {
  if (row.version !== expectedVersion) throw compositionConflict(row.id, expectedVersion);
}

function lifecycleConflict(code: string, message: string) {
  return new ConflictException({ code, message });
}

function present(row: PopupDetail) {
  return { ...row, targetPageIds: row.targetPages.map(({ pageId }) => pageId) };
}

async function assertReady(
  tx: Prisma.TransactionClient,
  input: ReturnType<typeof popupWriteFromRow>
) {
  const readiness = evaluatePopupReadiness(input, await loadPopupReadinessResources(tx, input));
  if (!readiness.ready)
    throw new BadRequestException({
      code: "POPUP_NOT_READY",
      message: "Fix readiness issues on this active popup.",
      issues: readiness.issues
    });
}
