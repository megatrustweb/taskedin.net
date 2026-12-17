import { ApiClientError } from "../../lib/api-client";

export interface AdminApiIssue {
  code: string;
  path: string;
  sectionId?: string;
}

export interface AdminEditorIssue {
  code: string;
  message: string;
  fieldId?: string;
  fieldPath?: string;
  sectionId?: string;
  sectionKey?: string;
  panel?: string;
  language?: "ar" | "en";
}

export interface AdminEditorFailure {
  title: string;
  message: string;
  issues: AdminEditorIssue[];
}

const MAX_ISSUES = 50;
const MAX_CODE_LENGTH = 64;
const MAX_PATH_LENGTH = 240;
const MAX_SECTION_ID_LENGTH = 100;
const safeCodePattern = /^[A-Z][A-Z0-9_]*$/;
const safePathPattern = /^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/;
const safeIdPattern = /^[A-Za-z0-9_-]+$/;

export function readAdminApiIssues(error: unknown): AdminApiIssue[] {
  if (!(error instanceof ApiClientError) || !isRecord(error.body)) return [];
  const body = error.body;
  const issues: AdminApiIssue[] = [];

  if (Array.isArray(body.issues)) {
    for (const candidate of body.issues) {
      const issue = readIssue(candidate);
      if (issue) issues.push(issue);
      if (issues.length === MAX_ISSUES) return issues;
    }
  }

  if (isRecord(body.fields)) {
    const code = safeCode(body.code) ?? "INVALID";
    for (const [path, value] of Object.entries(body.fields)) {
      if (!value || !safePath(path)) continue;
      issues.push({ code, path });
      if (issues.length === MAX_ISSUES) break;
    }
  }

  return issues;
}

function readIssue(value: unknown): AdminApiIssue | null {
  if (!isRecord(value)) return null;
  const code = safeCode(value.code);
  const path = safePath(value.path);
  if (!code || !path) return null;

  if (value.sectionId === undefined) return { code, path };
  if (
    typeof value.sectionId !== "string" ||
    value.sectionId.length > MAX_SECTION_ID_LENGTH ||
    !safeIdPattern.test(value.sectionId)
  ) {
    return null;
  }
  return { code, path, sectionId: value.sectionId };
}

function safeCode(value: unknown): string | null {
  return typeof value === "string" && value.length <= MAX_CODE_LENGTH && safeCodePattern.test(value)
    ? value
    : null;
}

function safePath(value: unknown): string | null {
  return typeof value === "string" && value.length <= MAX_PATH_LENGTH && safePathPattern.test(value)
    ? value
    : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
