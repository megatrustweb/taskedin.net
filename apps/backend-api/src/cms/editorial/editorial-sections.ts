import { withSectionId } from "./section-error.js";
import { BadRequestException, ConflictException, ForbiddenException } from "@nestjs/common";
import { type Prisma } from "@taskedin/database/client";
import { CUSTOM_CODE_RENDERER_KEY } from "@taskedin/shared-types-validation";
import {
  assertCustomCodeInstanceLimit,
  type CustomCodeOwner
} from "../composition/custom-code-instance-limit.js";
import { lockedSections, moveSections, removeSections } from "../composition/section-history.js";
import { restoreHistorySections } from "../composition/restore-history-sections.js";
import { presentationPreset } from "../shared/section-config-validation.js";
import type { SectionWriteValidationService } from "../shared/section-write-validation.service.js";
import type { AuthenticatedStaff } from "../../common/decorators/current-staff.decorator.js";
import type { EditorialSaveDto, WorkingRow } from "./editorial.dto.js";

type Tx = Prisma.TransactionClient;
const invalid = () => new BadRequestException("The section list does not match this owner.");

async function templateSources(
  tx: Tx,
  rows: WorkingRow[],
  actor: AuthenticatedStaff,
  replaceWith?: string
) {
  const sources = rows.flatMap(({ source }) => (source ? [source] : []));
  if (!sources.length && !replaceWith) return [];
  if (!actor.permissions.includes("templates.read")) throw new ForbiddenException();
  const ids = new Set(sources.map((s) => s.id));
  if (replaceWith) ids.add(replaceWith);
  const templates = await tx.template.findMany({
    where: { id: { in: [...ids] }, status: "ACTIVE" },
    select: {
      id: true,
      revision: true,
      sections: {
        orderBy: [{ ordering: "asc" }, { id: "asc" }],
        select: { id: true, blockDefinitionId: true, status: true }
      }
    }
  });
  if (templates.length !== ids.size) throw invalid();
  for (const { source, value, version } of rows) {
    if (!source) continue;
    const template = templates.find((t) => t.id === source.id);
    if (
      !template ||
      version ||
      !value ||
      source.revision !== template.revision ||
      !template.sections.some(
        (s) => s.id === source.sectionId && s.blockDefinitionId === value.blockDefinitionId
      )
    )
      throw new ConflictException("Template changed. Apply it again.");
  }
  return templates;
}

export async function writeSections(
  tx: Tx,
  owner: CustomCodeOwner,
  dto: EditorialSaveDto,
  actor: AuthenticatedStaff,
  validation: SectionWriteValidationService
) {
  const { ownerId, ownerType } = owner;
  const page = ownerType === "page";
  const rows = dto.sections;
  if (!rows) {
    if (dto.replaceWith) throw invalid();
    return { pageData: {}, codeChanges: [] };
  }
  if (page && !actor.permissions.includes("page_builder.write")) throw new ForbiddenException();
  if (!page && (dto.replaceWith || rows.some((r) => r.source))) throw invalid();
  const templates = await templateSources(tx, rows, actor, dto.replaceWith);
  const current = await lockedSections(tx, owner);
  const previous = new Map(current.map((item) => [item.id, item]));
  const ids = new Set(rows.map((r) => r.id));
  if (ids.size !== rows.length) throw invalid();
  const removed = current
    .filter((r) => !ids.has(r.id))
    .map((r) => ({ id: r.id, expectedSectionVersion: r.version }));
  const moved = [];
  const additions = [];
  const codeChanges = [];
  let visibilityChanged = false;
  for (const [ordering, row] of rows.entries()) {
    const { id, version, value } = row;
    const original = previous.get(id);
    if (page && value?.isRequired !== undefined) throw invalid();
    if (!version) {
      if (original || !value) throw invalid();
      additions.push({ ...value, ordering, editorId: id });
      continue;
    }
    if (!original || original.version !== version)
      throw new ConflictException("Section changed. Reload the editor.");
    if (ordering !== original.ordering) moved.push({ ...original, ordering });
    if (!value) continue;
    const select = {
      status: true,
      blockDefinition: {
        select: {
          id: true,
          styleKey: true,
          widgetDefinitionId: true,
          widgetDefinition: { select: { key: true } }
        }
      }
    } as const;
    const previousRow = page
      ? await tx.pageWidget.findUniqueOrThrow({ where: { id, pageId: ownerId }, select })
      : await tx.templateSection.findUniqueOrThrow({ where: { id, templateId: ownerId }, select });
    const block = previousRow.blockDefinition;
    if (!block || block.id !== value.blockDefinitionId) throw invalid();
    const { auditMetadata, ...data } = await validation
      .validate({ ...value, rendererDefinitionId: block.widgetDefinitionId }, tx)
      .catch((error) => withSectionId(error, id));
    if (
      block.widgetDefinition.key !== CUSTOM_CODE_RENDERER_KEY &&
      (presentationPreset(data.config) ?? "default") !== block.styleKey
    )
      throw invalid();
    if (auditMetadata) codeChanges.push({ ordering, ...auditMetadata });
    visibilityChanged ||= previousRow.status !== value.status;
    const change = {
      ...data,
      updatedById: actor.id,
      status: value.status,
      version: { increment: 1 }
    };
    if (page) await tx.pageWidget.update({ where: { id, pageId: ownerId, version }, data: change });
    else
      await tx.templateSection.update({
        where: { id, templateId: ownerId, version },
        data: { ...change, isRequired: value.isRequired }
      });
  }
  await removeSections(tx, owner, removed);
  await moveSections(tx, owner, moved, current);
  const restored = await restoreHistorySections(tx, owner, additions, validation, actor.id);
  codeChanges.push(...restored.codeChanges);
  for (const created of restored.created) {
    const source = rows[created.ordering]?.source;
    if (source)
      await tx.pageWidget.update({
        where: { id: created.id, pageId: ownerId },
        data: { sourceTemplateId: source.id, sourceTemplateSectionId: source.sectionId }
      });
  }
  await assertCustomCodeInstanceLimit(tx, owner);
  const replaced = templates.find((t) => t.id === dto.replaceWith);
  const matches =
    replaced &&
    replaced.sections.length === rows.length &&
    replaced.sections.every(
      (s, index) =>
        s.id === rows[index]?.source?.sectionId && s.status === rows[index]?.value?.status
    );
  const structural = visibilityChanged || removed.length || restored.created.length || moved.length;
  const pageData = replaced
    ? {
        compositionMode: matches ? ("TEMPLATE" as const) : ("CUSTOM" as const),
        sourceTemplateId: replaced.id,
        sourceTemplateRevision: replaced.revision
      }
    : structural
      ? { compositionMode: "CUSTOM" as const }
      : {};
  return { pageData, codeChanges };
}
