import { localizeAdminError } from "../../../i18n/admin-errors";
import type { AdminTranslator } from "../../../i18n/translator";
import {
  readAdminApiIssues,
  type AdminEditorFailure,
  type AdminEditorIssue
} from "../../editor-safety/editor-issues";
import { getSectionEditorTabs } from "../section-editors/registry";
import { getWidgetEditorConfig, getWidgetEditorFields } from "../section-editors/registry-core";
import type { SectionEditorSubject, SectionEditorTab } from "./types";

export interface CompositionIssueTarget {
  tab: SectionEditorTab;
  targetId: string;
}

export function resolveCompositionIssueTarget(
  issue: AdminEditorIssue,
  section: SectionEditorSubject
): CompositionIssueTarget {
  const path = issue.fieldPath ?? "";
  const segments = path.split(".").filter(Boolean);
  const tabs = getSectionEditorTabs(section);

  if (segments[0] === "config" && segments[1] === "sectionBackground" && tabs.includes("style")) {
    return { tab: "style", targetId: "widget-background-panel" };
  }
  if (segments[0] === "config" && segments[1] === "buttonStyles" && tabs.includes("style")) {
    return { tab: "style", targetId: "widget-buttons-panel" };
  }
  if (section.rendererKey === "custom_code") return customCodeIssueTarget(segments);

  const presentation = section.config.presentation;
  const preset =
    presentation &&
    typeof presentation === "object" &&
    !Array.isArray(presentation) &&
    typeof presentation.preset === "string"
      ? presentation.preset
      : "default";

  if (segments[0] === "contentAr" || segments[0] === "contentEn") {
    if (
      (section.rendererKey === "blog_post_content" || section.rendererKey === "feature_guide") &&
      segments[1] === "figures"
    ) {
      return { tab: "content", targetId: "widget-html" };
    }
    const field = getWidgetEditorFields(section.rendererKey, preset).find(
      (candidate) => candidate.key === segments[1] && candidate.target === "content"
    );
    return {
      tab: field?.tab === "advanced" && tabs.includes("advanced") ? "advanced" : "content",
      targetId: segments[1] ? `widget-${segments[1]}` : "widget-content-json"
    };
  }

  if (segments[0] === "config" && segments[1] === "presentation") {
    return tabs.includes("style")
      ? { tab: "style", targetId: "widget-style-panel" }
      : { tab: "advanced", targetId: "section-inspector-panel" };
  }

  if (segments[0] === "config" && segments[1]) {
    const key = segments[1];
    if (preset === "homeHeroV2" && ["trustpilotUrl", "trustpilotExternalLinkKey"].includes(key)) {
      return { tab: "content", targetId: `widget-${key}` };
    }
    const config = getWidgetEditorConfig(section.rendererKey);
    const field = getWidgetEditorFields(section.rendererKey, preset).find(
      (candidate) => candidate.key === key
    );
    if (field) {
      return {
        tab: field.tab === "content" ? "content" : "advanced",
        targetId: `widget-${key}`
      };
    }
    if (config?.repeatedJson?.includes(key) || /^\d+$/.test(segments[2] ?? "")) {
      return { tab: "content", targetId: `widget-${key}` };
    }
    if (!config) return { tab: "advanced", targetId: "widget-config-json" };
    return {
      tab: tabs.includes("advanced") ? "advanced" : "content",
      targetId: "section-inspector-panel"
    };
  }

  return { tab: tabs[0] ?? "advanced", targetId: "section-inspector-panel" };
}

export function compositionIssueLanguage(issue: AdminEditorIssue): "ar" | "en" | undefined {
  if (issue.language) return issue.language;
  if (issue.fieldPath?.startsWith("contentAr.")) return "ar";
  if (issue.fieldPath?.startsWith("contentEn.")) return "en";
  return undefined;
}

export function mapCompositionFailure(
  error: unknown,
  section: SectionEditorSubject,
  translator: AdminTranslator
): AdminEditorFailure {
  const issues = readAdminApiIssues(error).map((apiIssue) => {
    const baseIssue: AdminEditorIssue = {
      code: apiIssue.code,
      fieldPath: apiIssue.path,
      message: translator.t("pageBuilder.composition.validation.issue", {
        field: apiIssue.path
      }),
      sectionId: apiIssue.sectionId ?? section.id,
      sectionKey: section.blockKey
    };
    const target = resolveCompositionIssueTarget(baseIssue, section);
    return {
      ...baseIssue,
      fieldId: target.targetId,
      language: compositionIssueLanguage(baseIssue),
      panel: target.tab
    };
  });

  return {
    title: translator.t("pageBuilder.composition.validation.title"),
    message:
      issues.length > 0
        ? translator.t("pageBuilder.composition.validation.review")
        : localizeAdminError(error, translator, "pageBuilder.composition.error"),
    issues
  };
}

export function countCompositionIssuesBySection(issues: readonly AdminEditorIssue[]) {
  const counts = new Map<string, number>();
  for (const issue of issues) {
    if (!issue.sectionId) continue;
    counts.set(issue.sectionId, (counts.get(issue.sectionId) ?? 0) + 1);
  }
  return counts;
}

function customCodeIssueTarget(segments: readonly string[]): CompositionIssueTarget {
  if ((segments[0] === "contentAr" || segments[0] === "contentEn") && segments[1]) {
    const language = segments[0] === "contentAr" ? "ar" : "en";
    if (segments[1] === "html") {
      return { tab: "content", targetId: `custom-code-html-${language}` };
    }
    if (segments[1] === "frameTitle") {
      return { tab: "content", targetId: `custom-code-title-${language}` };
    }
  }
  if (segments[0] === "config" && ["css", "javascript"].includes(segments[1] ?? "")) {
    return { tab: "content", targetId: `custom-code-${segments[1]}` };
  }
  return { tab: "advanced", targetId: "section-inspector-panel" };
}
