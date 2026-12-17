import { localizeAdminError } from "../../../i18n/admin-errors";
import { createAdminTranslator, type AdminTranslator } from "../../../i18n/translator";
import { ApiClientError } from "../../../lib/api-client";
import { sameEditorBaseline } from "../../editor-safety/editor-dirty-state";
import {
  readAdminApiIssues,
  type AdminEditorFailure,
  type AdminEditorIssue
} from "../../editor-safety/editor-issues";
import type { TemplateMetadataValue } from "./template-metadata-value";

interface TemplateIssueTarget {
  fieldId: string;
  language?: "ar" | "en";
}

const fieldTargets: Record<string, TemplateIssueTarget> = {
  key: { fieldId: "template-key" },
  nameAr: { fieldId: "template-name", language: "ar" },
  nameEn: { fieldId: "template-name", language: "en" },
  descriptionAr: { fieldId: "template-description", language: "ar" },
  descriptionEn: { fieldId: "template-description", language: "en" },
  purpose: { fieldId: "template-purpose" }
};

const conflictPaths: Record<string, keyof typeof fieldTargets> = {
  SYSTEM_TEMPLATE_KEY_IMMUTABLE: "key",
  TEMPLATE_KEY_EXISTS: "key",
  TEMPLATE_PURPOSE_IMMUTABLE: "purpose"
};

export function templateMetadataIsDirty(
  current: TemplateMetadataValue,
  baseline: TemplateMetadataValue
) {
  return !sameEditorBaseline(current, baseline);
}

export function validateTemplateMetadata(
  value: TemplateMetadataValue,
  translator: AdminTranslator = createAdminTranslator("en")
): AdminEditorIssue[] {
  const issues: AdminEditorIssue[] = [];
  required(issues, value.key, "key", translator);
  required(issues, value.nameAr, "nameAr", translator);
  required(issues, value.nameEn, "nameEn", translator);
  maximum(issues, value.key, "key", 80, translator);
  maximum(issues, value.nameAr, "nameAr", 160, translator);
  maximum(issues, value.nameEn, "nameEn", 160, translator);
  maximum(issues, value.descriptionAr, "descriptionAr", 500, translator);
  maximum(issues, value.descriptionEn, "descriptionEn", 500, translator);
  return issues;
}

export function mapTemplateEditorFailure(
  error: unknown,
  translator: AdminTranslator
): AdminEditorFailure {
  const apiIssues = readAdminApiIssues(error);
  const errorCode = readErrorCode(error);
  if (apiIssues.length === 0 && errorCode && conflictPaths[errorCode]) {
    apiIssues.push({ code: errorCode, path: conflictPaths[errorCode] });
  }
  const issues = apiIssues.map((apiIssue) =>
    issueFor(
      apiIssue.code,
      apiIssue.path,
      conflictMessage(apiIssue.code, apiIssue.path, translator)
    )
  );
  return {
    title: translator.t("pageBuilder.templates.validation.title"),
    message:
      issues.length > 0
        ? translator.t("pageBuilder.templates.validation.review")
        : localizeAdminError(error, translator, "pageBuilder.templates.error.save"),
    issues
  };
}

export function templateIssueMessage(
  issues: readonly AdminEditorIssue[],
  path: string
): string | undefined {
  return issues.find((issue) => issue.fieldPath === path)?.message;
}

function issueFor(code: string, path: string, message: string): AdminEditorIssue {
  const target = fieldTargets[path];
  return {
    code,
    fieldId: target?.fieldId,
    fieldPath: path,
    language: target?.language,
    message
  };
}

function required(
  issues: AdminEditorIssue[],
  value: string,
  path: string,
  translator: AdminTranslator
) {
  if (!value.trim()) {
    issues.push(
      issueFor("REQUIRED", path, translator.t("pageBuilder.templates.validation.required"))
    );
  }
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
      issueFor(
        "TOO_LONG",
        path,
        translator.t("pageBuilder.templates.validation.tooLong", { count: limit })
      )
    );
  }
}

function conflictMessage(code: string, path: string, translator: AdminTranslator): string {
  if (code === "TEMPLATE_KEY_EXISTS") return translator.t("pageBuilder.templates.form.keyTaken");
  if (code === "SYSTEM_TEMPLATE_KEY_IMMUTABLE") {
    return translator.t("pageBuilder.templates.validation.systemKeyLocked");
  }
  if (code === "TEMPLATE_PURPOSE_IMMUTABLE") {
    return translator.t("pageBuilder.templates.validation.purposeLocked");
  }
  return translator.t("pageBuilder.templates.validation.reviewField", { field: path });
}

function readErrorCode(error: unknown): string | null {
  if (!(error instanceof ApiClientError) || !isRecord(error.body)) return null;
  return typeof error.body.code === "string" ? error.body.code : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
