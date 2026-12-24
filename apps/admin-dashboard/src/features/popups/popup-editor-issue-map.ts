import type { AdminTranslator } from "../../i18n/translator";
import { popupIssueMessageKey } from "./popup-localization";
import type { PopupEditorIssue, PopupEditorSection } from "./popup-editor-issue-types";

type IssueDescriptor = Omit<PopupEditorIssue, "code" | "fieldPath" | "message"> & {
  message: string;
};

export function mapPopupValidationIssues(
  issues: readonly unknown[],
  translator?: AdminTranslator
): PopupEditorIssue[] {
  return issues.flatMap((candidate) => {
    if (!isRecord(candidate)) return [];
    const path = normalizePath(candidate.path).replace(/^defaults\./, "");
    if (!path) return [];
    const described = describeIssue(path);
    return [
      {
        ...described,
        code: safeCode(candidate.code),
        fieldPath: path,
        message: translator ? translator.t(popupIssueMessageKey(path)) : described.message
      }
    ];
  });
}

function describeIssue(path: string): IssueDescriptor {
  const localized = /^(?:content|name)(Ar|En)(?:\.(.+))?$/.exec(path);
  const language = localized?.[1] === "Ar" ? "ar" : localized?.[1] === "En" ? "en" : undefined;
  const field = localized?.[2] ?? (path.startsWith("name") ? "name" : path);
  const prefix = language === "ar" ? "Arabic" : "English";

  if (field === "name")
    return issue(
      "global",
      "popup-name",
      `${prefix} internal name`,
      "Enter an internal name.",
      language
    );
  if (field === "headline")
    return issue("content", "popup-headline", `${prefix} headline`, "Enter a headline.", language);
  if (field === "description")
    return issue(
      "content",
      "popup-description",
      `${prefix} description`,
      "Review this description.",
      language
    );
  if (field === "dismissLabel" || field === "closeLabel") {
    const label = field === "dismissLabel" ? "dismiss label" : "close label";
    return issue(
      "content",
      `popup-${field === "dismissLabel" ? "dismiss" : "close"}`,
      `${prefix} ${label}`,
      `Enter a ${label}.`,
      language
    );
  }
  const benefit = /^benefits\.(\d+)(?:\.(?:text|iconColor|iconKey|iconMediaId))?$/.exec(field);
  if (benefit) {
    const index = Number(benefit[1]);
    return issue(
      "benefits",
      `popup-benefit-${index}`,
      `${prefix} benefit ${index + 1}`,
      "Enter benefit copy.",
      language
    );
  }
  const leadLabel = /^formLabels\.([A-Za-z0-9]+)$/.exec(field);
  if (leadLabel) {
    const key = leadLabel[1]!;
    return issue(
      "lead-form",
      `popup-lead-${key}`,
      `${prefix} ${humanizeLeadLabel(key)}`,
      "Enter a label.",
      language
    );
  }
  if (field === "imageAlt")
    return issue(
      "media",
      "popup-image-alt",
      `${prefix} image alt text`,
      "Enter image alt text.",
      language
    );
  if (field === "ctaLabel")
    return issue(
      "action",
      "popup-cta-label",
      `${prefix} CTA label`,
      "Enter a CTA label or remove the destination.",
      language
    );
  if (path === "targetPageIds" || path.startsWith("targetPageIds."))
    return issue(
      "global",
      "popup-target-pages",
      "Selected Pages",
      "Choose at least one published Page."
    );
  if (path === "targetMode")
    return issue("global", "popup-target-mode", "Page scope", "Choose a Page scope.");
  if (path === "delayMs")
    return issue(
      "global",
      "popup-delay",
      "Appearance delay",
      "Enter a delay from 0 to 60 seconds."
    );
  if (path.startsWith("config.trigger"))
    return issue(
      "global",
      "popup-scroll-percent",
      "Scroll percentage",
      "Enter a whole percentage from 1 to 100."
    );
  if (path === "priority")
    return issue("global", "popup-priority", "Priority", "Enter a priority from 0 to 1000.");
  if (path === "kind") return issue("global", "popup-type", "Popup type", "Choose a popup type.");
  if (["sharedMediaId", "mediaIdAr", "mediaIdEn"].includes(path)) {
    const label =
      path === "sharedMediaId"
        ? "Shared image"
        : path === "mediaIdAr"
          ? "Arabic image"
          : "English image";
    return issue(
      "media",
      `popup-${path.replace(/Id$/, "").replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`,
      label,
      "Choose a public popup image."
    );
  }
  if (path.startsWith("config.destination"))
    return issue(
      "action",
      "popup-cta-destination",
      "CTA destination",
      "Choose a reachable destination or remove the CTA labels."
    );
  if (path === "config.openInNewTab")
    return issue(
      "action",
      "popup-cta-new-tab",
      "CTA window behavior",
      "Review the CTA window behavior."
    );
  return issue(
    "global",
    "popup-global-settings",
    "Popup settings",
    "Review this field and try again."
  );
}

function issue(
  section: PopupEditorSection,
  fieldId: string,
  label: string,
  message: string,
  language?: "ar" | "en"
): IssueDescriptor {
  return { fieldId, label, message, panel: section, section, ...(language ? { language } : {}) };
}

function safeCode(value: unknown): string {
  return typeof value === "string" && /^[A-Z][A-Z0-9_]{0,63}$/.test(value) ? value : "INVALID";
}

function normalizePath(value: unknown): string {
  const path =
    typeof value === "string"
      ? value
      : Array.isArray(value)
        ? value.filter((part) => typeof part === "string" || typeof part === "number").join(".")
        : "";
  return path.length <= 240 && /^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/.test(path) ? path : "";
}

function humanizeLeadLabel(value: string): string {
  const text = value.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return text.endsWith("placeholder") ? text : `${text} label`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
