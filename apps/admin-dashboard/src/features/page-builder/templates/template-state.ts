import type { TemplateDependencies, TemplateSummary } from "../types";

export function activeTemplateOptions(templates: readonly TemplateSummary[]): TemplateSummary[] {
  return templates.filter((template) => template.status === "ACTIVE");
}

export function templatePurposeIsEditable(
  dependencies: Pick<TemplateDependencies, "pageCount">
): boolean {
  return dependencies.pageCount === 0;
}
