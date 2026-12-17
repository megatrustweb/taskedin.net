import { Inject, Injectable } from "@nestjs/common";
import { createHash } from "node:crypto";
import { AuditService } from "../../audit/audit.service.js";
import {
  PublicReadCacheService,
  PUBLIC_BOOTSTRAP_CACHE_KEY
} from "../../common/cache/public-read-cache.service.js";
import { PrismaService } from "../../database/prisma.service.js";
import type { ConfirmDeletionDto, DeletionSubjectDto } from "./deletion.dto.js";
import { deletionDestinations } from "./deletion-destinations.js";
import { checkMode, executeDeletion, stale } from "./deletion-execute.js";
import { lockDestinations } from "./deletion-lock.js";
import { inspectSubject, requireAccess, type Actor, type Tx } from "./deletion-subject.js";

async function review(tx: Tx, dto: DeletionSubjectDto, actor: Actor) {
  const { kind, id } = dto;
  const subject = await inspectSubject(tx, dto, actor);
  const references = await deletionDestinations(tx, dto, subject, actor);
  const { assigned, canDelete, canCascade, pages, posts, features, taxonomy } = subject;
  const token = createHash("sha256")
    .update(
      JSON.stringify({
        actorId: actor.id,
        kind,
        id,
        taxonomy,
        pages,
        posts,
        features,
        ...references
      })
    )
    .digest("hex");
  return { subject, preview: { kind, id, token, assigned, canDelete, canCascade, ...references } };
}

@Injectable()
export class DeletionsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(PublicReadCacheService) private readonly cache: PublicReadCacheService
  ) {}

  preview(dto: DeletionSubjectDto, actor: Actor) {
    requireAccess(actor, dto.kind);
    return this.prisma.$transaction(async (tx) => (await review(tx, dto, actor)).preview, {
      isolationLevel: "RepeatableRead",
      timeout: 10000
    });
  }

  async confirm(dto: ConfirmDeletionDto, actor: Actor) {
    requireAccess(actor, dto.kind);
    const result = await this.prisma.$transaction(
      async (tx) => {
        await lockDestinations(tx);
        const { preview, subject } = await review(tx, dto, actor);
        if (preview.token !== dto.token) throw stale();
        checkMode(
          dto,
          subject,
          Boolean(preview.blockers.length),
          Boolean(preview.cascadeBlockers.length)
        );
        return executeDeletion(tx, this.audit, subject, dto, actor.id);
      },
      { isolationLevel: "ReadCommitted", timeout: 10000 }
    );
    this.cache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return result;
  }
}
