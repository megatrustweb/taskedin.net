import { withSectionId } from "../editorial/section-error.js";
import { BadRequestException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import { CUSTOM_CODE_RENDERER_KEY } from "@taskedin/shared-types-validation";

import { presentationPreset } from "../shared/section-config-validation.js";
import { safeSectionValidationException } from "../shared/section-validation-error.js";
import type { SectionWriteValidationService } from "../shared/section-write-validation.service.js";
import type { CustomCodeOwner } from "./custom-code-instance-limit.js";
import type { SectionSnapshot } from "./dto/section-history.dto.js";

type OrderedSnapshot = SectionSnapshot & { ordering: number; editorId?: string };

export async function restoreHistorySections(
  tx: Prisma.TransactionClient,
  owner: CustomCodeOwner,
  snapshots: OrderedSnapshot[],
  validation: SectionWriteValidationService,
  actorId?: string
) {
  if (!snapshots.length) return { created: [], codeChanges: [] };
  const blocks = await tx.blockDefinition.findMany({
    where: {
      id: { in: [...new Set(snapshots.map((snapshot) => snapshot.blockDefinitionId))] },
      status: "ACTIVE",
      widgetDefinition: { status: "ACTIVE" }
    },
    select: {
      id: true,
      styleKey: true,
      widgetDefinitionId: true,
      widgetDefinition: { select: { key: true } }
    }
  });
  const definitions = new Map(blocks.map((block) => [block.id, block]));
  const pages: Prisma.PageWidgetCreateManyInput[] = [];
  const templates: Prisma.TemplateSectionCreateManyInput[] = [];
  const codeChanges = [];
  for (const snapshot of snapshots) {
    const block = definitions.get(snapshot.blockDefinitionId);
    if (!block) throw new BadRequestException("Only active Blocks can be restored.");
    const { auditMetadata, ...normalized } = await validation
      .validate(
        {
          rendererDefinitionId: block.widgetDefinitionId,
          contentAr: snapshot.contentAr,
          contentEn: snapshot.contentEn,
          config: snapshot.config
        },
        tx
      )
      .catch((error) => {
        if (snapshot.editorId) withSectionId(error, snapshot.editorId);
        throw error;
      });
    if (
      block.widgetDefinition.key !== CUSTOM_CODE_RENDERER_KEY &&
      (presentationPreset(normalized.config) ?? "default") !== block.styleKey
    ) {
      throw safeSectionValidationException("SECTION_CONFIG_VALIDATION_FAILED", [
        { code: "INVALID_CHOICE", path: "config.presentation.preset" }
      ]);
    }
    if (auditMetadata) codeChanges.push({ ordering: snapshot.ordering, ...auditMetadata });
    const data = {
      ...normalized,
      blockDefinitionId: block.id,
      status: snapshot.status,
      ordering: snapshot.ordering,
      createdById: actorId,
      updatedById: actorId
    };
    if (owner.ownerType === "page") {
      pages.push({ ...data, pageId: owner.ownerId, widgetDefinitionId: block.widgetDefinitionId });
    } else {
      templates.push({
        ...data,
        templateId: owner.ownerId,
        isRequired: snapshot.isRequired ?? false
      });
    }
  }
  const select = { id: true, ordering: true, version: true } as const;
  const created =
    owner.ownerType === "page"
      ? await tx.pageWidget.createManyAndReturn({ data: pages, select })
      : await tx.templateSection.createManyAndReturn({ data: templates, select });
  return { created, codeChanges };
}
