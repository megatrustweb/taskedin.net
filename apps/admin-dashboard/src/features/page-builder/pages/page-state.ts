import { featureDetailTemplates } from "@taskedin/shared-types-validation";
import { editorialDefaults, type EditorialScope } from "./editorial-paths";
import type { PageCompositionMode, PagePurpose, TemplateSummary } from "../types";
import type { PageBuilderApi } from "../api";
import { createAdminTranslator, type AdminTranslator } from "../../../i18n/translator";
import { localizedTemplateName } from "../page-builder-localization";

const englishTranslator = createAdminTranslator("en");

interface TemplateLineage {
  compositionMode?: PageCompositionMode;
  sourceTemplate?: { nameAr: string; nameEn: string } | null;
}

export async function loadAvailableTemplates(api: Pick<PageBuilderApi, "listTemplates">) {
  const load = (page: number) => api.listTemplates(`?status=ACTIVE&page=${page}&pageSize=100`);
  const first = await load(1);
  const templates = new Map(first.items.map((template) => [template.id, template]));
  for (let page = 2; page <= first.pagination.totalPages; page++) {
    const next = await load(page);
    for (const template of next.items) templates.set(template.id, template);
    if (!next.pagination.hasNextPage) break;
  }
  return Array.from(templates.values());
}

export function editorialTemplateOptions(
  templates: readonly TemplateSummary[],
  scope: EditorialScope,
  canApplyTemplates: boolean
) {
  const defaults = editorialDefaults[scope];
  const active = templates.filter((template) => template.status === "ACTIVE" && template.purpose);
  const keys =
    scope === "features" ? featureDetailTemplates.map(({ key }) => key) : [defaults.template];
  const originals = keys.flatMap((key) => {
    return active.filter(
      (template) =>
        template.isSystem && template.key === key && template.purpose === defaults.purpose
    );
  });
  if (scope === "blogs" || !canApplyTemplates) return originals;
  return [...originals, ...active.filter((template) => !originals.includes(template))];
}

export function compatibleTemplateOptions(
  templates: readonly TemplateSummary[],
  purpose?: PagePurpose | null
): TemplateSummary[] {
  void purpose;
  return templates.filter((template) => template.status === "ACTIVE");
}

export function templateSelectionLabel(
  template: TemplateSummary,
  translator: AdminTranslator = englishTranslator
): string {
  return `${localizedTemplateName(template, translator.locale)} · ${translator.plural(
    "pageBuilder.templates.sectionCount",
    template.sectionCount
  )}`;
}

export function compositionTemplateLabel(
  page: TemplateLineage,
  translator: AdminTranslator = englishTranslator
): string {
  const templateName = page.sourceTemplate
    ? localizedTemplateName(page.sourceTemplate, translator.locale)
    : undefined;
  if (page.compositionMode === "CUSTOM") {
    return templateName
      ? translator.t("pageBuilder.page.template.customBasedOn", { name: templateName })
      : translator.t("pageBuilder.templates.kind.custom");
  }
  return templateName ?? translator.t("pageBuilder.page.template.unavailable");
}

export function templateApplicationCopy(
  mode: "REPLACE" | "APPEND",
  translator: AdminTranslator = englishTranslator
) {
  return mode === "REPLACE"
    ? {
        action: translator.t("pageBuilder.page.template.replace.action"),
        confirmationRequired: true,
        description: translator.t("pageBuilder.page.template.replace.description")
      }
    : {
        action: translator.t("pageBuilder.page.template.append.action"),
        confirmationRequired: true,
        description: translator.t("pageBuilder.page.template.append.description")
      };
}
