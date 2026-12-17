import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import {
  popupCampaignKindSchema,
  popupCampaignWriteSchema,
  type PopupCampaignKind
} from "@taskedin/shared-types-validation";
import { AuditService } from "../../audit/audit.service.js";
import { PrismaService } from "../../database/prisma.service.js";
import { compositionConflict } from "../shared/optimistic-update.js";
import type { WritePopupTypeDefaultsDto } from "./dto/popups.dto.js";
import { evaluatePopupReadiness, loadPopupReadinessResources } from "./popup-readiness.js";
import { parsePopupWrite } from "./popup-state.js";

@Injectable()
export class PopupTypeDefaultsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async list() {
    const records = await this.prisma.popupTypeDefaults.findMany();
    return {
      items: popupCampaignKindSchema.options.map((kind) => {
        const record = records.find((row) => row.kind === kind);
        const parsed = popupCampaignWriteSchema.safeParse(record?.defaults);
        return {
          kind,
          version: record?.version ?? 0,
          defaults: parsed.success && parsed.data.kind === kind ? parsed.data : null
        };
      })
    };
  }

  async update(kind: PopupCampaignKind, dto: WritePopupTypeDefaultsDto, actorId?: string) {
    const { expectedVersion } = dto;
    const defaults = parsePopupWrite(dto.defaults);
    if (kind !== defaults.kind) throw new BadRequestException("Mismatched popup type.");

    return this.prisma.$transaction(async (tx) => {
      const resources = await loadPopupReadinessResources(tx, defaults);
      // Authoring presets need not be publishable, but all supplied references must resolve.
      const issues = evaluatePopupReadiness(defaults, resources).issues.filter(
        ({ code }) => code !== "POPUP_IMAGE_REQUIRED" && code !== "TARGET_PAGES_REQUIRED"
      );
      if (issues.length) throw new BadRequestException({ code: "POPUP_VALIDATION_FAILED", issues });

      const data = { defaults: defaults as Prisma.InputJsonValue };
      // The first save claims a type by its unique enum key, even with concurrent editors.
      const result =
        expectedVersion === 0
          ? await tx.popupTypeDefaults.createMany({
              data: [{ kind, ...data }],
              skipDuplicates: true
            })
          : await tx.popupTypeDefaults.updateMany({
              where: { kind, version: expectedVersion },
              data: { ...data, version: { increment: 1 } }
            });
      if (result.count !== 1) throw compositionConflict(kind, expectedVersion);

      const version = expectedVersion + 1;
      await this.audit.write(
        {
          actorId,
          action: "popup.type_defaults.update",
          entityType: "PopupTypeDefaults",
          entityId: kind,
          metadata: { expectedVersion, version }
        },
        tx
      );
      return { kind, version, defaults };
    });
  }
}
