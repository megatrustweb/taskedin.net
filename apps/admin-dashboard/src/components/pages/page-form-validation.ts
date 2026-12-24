import { sanitizePublicCanonicalUrl } from "@taskedin/shared-types-validation";

import { localizeAdminError } from "../../i18n/admin-errors";
import { createAdminTranslator, type AdminTranslator } from "../../i18n/translator";
import {
  readAdminApiIssues,
  type AdminEditorFailure,
  type AdminEditorIssue
} from "../../features/editor-safety/editor-issues";
import type { PageFormValue } from "./page-form-values";

export type PageFailureOperation = "create" | "save" | "publish";

interface PageIssueTarget {
  fieldId: string;
  language?: "ar" | "en";
  panel: "basic" | "search" | "social" | "blog";
}

const fieldTargets: Record<string, PageIssueTarget> = {
  publishedAt: { fieldId: "blog-published-at", panel: "blog" },
  "blog.publishedAt": { fieldId: "blog-published-at", panel: "blog" },
  titleAr: { fieldId: "page-title", language: "ar", panel: "basic" },
  titleEn: { fieldId: "page-title", language: "en", panel: "basic" },
  slugAr: { fieldId: "page-slug", language: "ar", panel: "basic" },
  slugEn: { fieldId: "page-slug", language: "en", panel: "basic" },
  templateId: { fieldId: "page-template", panel: "basic" },
  parentId: { fieldId: "page-parent", panel: "basic" },
  status: { fieldId: "page-status", panel: "basic" },
  indexable: { fieldId: "page-indexable", panel: "basic" },
  "seo.metaTitleAr": { fieldId: "page-seo-title", language: "ar", panel: "search" },
  "seo.metaTitleEn": { fieldId: "page-seo-title", language: "en", panel: "search" },
  "seo.metaDescriptionAr": {
    fieldId: "page-seo-description",
    language: "ar",
    panel: "search"
  },
  "seo.metaDescriptionEn": {
    fieldId: "page-seo-description",
    language: "en",
    panel: "search"
  },
  "seo.focusKeyphraseAr": {
    fieldId: "page-focus-keyphrase",
    language: "ar",
    panel: "search"
  },
  "seo.focusKeyphraseEn": {
    fieldId: "page-focus-keyphrase",
    language: "en",
    panel: "search"
  },
  canonicalUrlAr: { fieldId: "page-canonical", language: "ar", panel: "search" },
  canonicalUrlEn: { fieldId: "page-canonical", language: "en", panel: "search" },
  "openGraph.titleAr": { fieldId: "page-og-title", language: "ar", panel: "social" },
  "openGraph.titleEn": { fieldId: "page-og-title", language: "en", panel: "social" },
  "openGraph.descriptionAr": {
    fieldId: "page-og-description",
    language: "ar",
    panel: "social"
  },
  "openGraph.descriptionEn": {
    fieldId: "page-og-description",
    language: "en",
    panel: "social"
  },
  "seo.imageMediaId": { fieldId: "page-seo-image", panel: "search" },
  "openGraph.imageMediaId": { fieldId: "page-og-image", panel: "social" }
};

export function resolvePageIssueTarget(path: string): PageIssueTarget | null {
  return fieldTargets[path] ?? null;
}

export function pageIssueMessage(
  issues: readonly AdminEditorIssue[],
  path: string
): string | undefined {
  return issues.find((issue) => issue.fieldPath === path)?.message;
}

export function validatePageForm(
  value: PageFormValue,
  translator: AdminTranslator = createAdminTranslator("en")
): AdminEditorIssue[] {
  const issues: AdminEditorIssue[] = [];
  required(issues, value.titleAr, "titleAr", translator);
  required(issues, value.titleEn, "titleEn", translator);
  required(issues, value.slugAr, "slugAr", translator);
  required(issues, value.slugEn, "slugEn", translator);
  required(issues, value.templateId, "templateId", translator);
  maximum(issues, value.slugAr, "slugAr", 200, translator);
  maximum(issues, value.slugEn, "slugEn", 200, translator);
  maximum(issues, value.seo.metaTitleAr, "seo.metaTitleAr", 70, translator);
  maximum(issues, value.seo.metaTitleEn, "seo.metaTitleEn", 70, translator);
  maximum(issues, value.seo.metaDescriptionAr, "seo.metaDescriptionAr", 320, translator);
  maximum(issues, value.seo.metaDescriptionEn, "seo.metaDescriptionEn", 320, translator);
  maximum(issues, value.seo.focusKeyphraseAr, "seo.focusKeyphraseAr", 120, translator);
  maximum(issues, value.seo.focusKeyphraseEn, "seo.focusKeyphraseEn", 120, translator);
  maximum(issues, value.openGraph.titleAr, "openGraph.titleAr", 95, translator);
  maximum(issues, value.openGraph.titleEn, "openGraph.titleEn", 95, translator);
  maximum(issues, value.openGraph.descriptionAr, "openGraph.descriptionAr", 300, translator);
  maximum(issues, value.openGraph.descriptionEn, "openGraph.descriptionEn", 300, translator);
  canonical(issues, value.canonicalUrlAr, "canonicalUrlAr", translator);
  canonical(issues, value.canonicalUrlEn, "canonicalUrlEn", translator);
  return issues;
}

export function mapPageEditorFailure(
  error: unknown,
  operation: PageFailureOperation,
  translator: AdminTranslator
): AdminEditorFailure {
  const issues = readAdminApiIssues(error).map((apiIssue) => {
    const target = resolvePageIssueTarget(apiIssue.path);
    const isSectionIssue = Boolean(apiIssue.sectionId);
    if (
      target?.panel === "blog" &&
      apiIssue.code === "PAST_TIMESTAMP_REQUIRED" &&
      !isSectionIssue
    ) {
      return issueFor(
        apiIssue.code,
        apiIssue.path,
        translator.t("content.blog.validation.pastPublication")
      );
    }
    return {
      code: apiIssue.code,
      fieldId: target?.fieldId,
      fieldPath: apiIssue.path,
      language: target?.language ?? issueLanguage(apiIssue.path),
      message:
        apiIssue.code === "PAGE_SLUG_EXISTS"
          ? translator.t(
              apiIssue.path === "slugAr"
                ? "pages.validation.slugArabicInUse"
                : "pages.validation.slugEnglishInUse"
            )
          : translator.t("pages.validation.reviewField", { field: apiIssue.path }),
      panel: isSectionIssue ? "composition" : target?.panel,
      sectionId: apiIssue.sectionId
    } satisfies AdminEditorIssue;
  });
  const fallbackKey = operation === "create" ? "pages.errors.save" : "pages.errors.update";
  return {
    title: translator.t(
      operation === "publish"
        ? "pages.validation.publishTitle"
        : operation === "create"
          ? "pages.create.failureTitle"
          : "pages.validation.saveTitle"
    ),
    message:
      issues.length > 0
        ? translator.t("pages.validation.review")
        : localizeAdminError(error, translator, fallbackKey),
    issues
  };
}

function issueFor(code: string, path: string, message: string): AdminEditorIssue {
  const target = resolvePageIssueTarget(path);
  return {
    code,
    fieldId: target?.fieldId,
    fieldPath: path,
    language: target?.language,
    message,
    panel: target?.panel
  };
}

function required(
  issues: AdminEditorIssue[],
  value: string,
  path: string,
  translator: AdminTranslator
) {
  if (!value.trim())
    issues.push(issueFor("REQUIRED", path, translator.t("pages.validation.required")));
}

function maximum(
  issues: AdminEditorIssue[],
  value: string,
  path: string,
  limit: number,
  translator: AdminTranslator
) {
  if (value.length > limit) {
    issues.push(
      issueFor("TOO_LONG", path, translator.t("pages.validation.tooLong", { count: limit }))
    );
  }
}

function canonical(
  issues: AdminEditorIssue[],
  value: string,
  path: string,
  translator: AdminTranslator
) {
  if (value && sanitizePublicCanonicalUrl(value) === null) {
    issues.push(issueFor("INVALID_URL", path, translator.t("pages.validation.canonical")));
  }
}

function issueLanguage(path: string): "ar" | "en" | undefined {
  if (path.startsWith("contentAr.") || path.endsWith("Ar")) return "ar";
  if (path.startsWith("contentEn.") || path.endsWith("En")) return "en";
  return undefined;
}
