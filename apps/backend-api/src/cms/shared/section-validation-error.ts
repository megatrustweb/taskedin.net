import { BadRequestException } from "@nestjs/common";
import type { ZodIssue } from "zod";

export interface SafeSectionValidationIssue {
  code: string;
  path: string;
  sectionId?: string;
}

const MAX_SECTION_ISSUES = 50;
const MAX_SECTION_PATH_LENGTH = 240;
const MAX_PATH_SEGMENT_LENGTH = 64;

export function zodSectionIssues(
  prefix: "contentAr" | "contentEn" | "config",
  issues: readonly ZodIssue[]
): SafeSectionValidationIssue[] {
  const safeIssues: SafeSectionValidationIssue[] = [];
  const seen = new Set<string>();

  for (const issue of issues) {
    const code = zodIssueCode(issue);
    const suffix = issue.path.map(safePathSegment).filter(Boolean).join(".");
    const path = (suffix ? `${prefix}.${suffix}` : prefix).slice(0, MAX_SECTION_PATH_LENGTH);
    const identity = `${code}\u0000${path}`;
    if (seen.has(identity)) continue;
    seen.add(identity);
    safeIssues.push({ code, path });
    if (safeIssues.length === MAX_SECTION_ISSUES) break;
  }

  return safeIssues;
}

export function safeSectionValidationException(
  code: string,
  issues: readonly SafeSectionValidationIssue[]
): BadRequestException {
  return new BadRequestException({
    code,
    message: "Review the highlighted section fields.",
    issues: issues.slice(0, MAX_SECTION_ISSUES).map((issue) => ({
      code: issue.code,
      path: issue.path.slice(0, MAX_SECTION_PATH_LENGTH),
      ...(issue.sectionId ? { sectionId: issue.sectionId.slice(0, 100) } : {})
    }))
  });
}

function safePathSegment(segment: PropertyKey): string {
  const value = String(segment).slice(0, MAX_PATH_SEGMENT_LENGTH);
  return value.replace(/[^a-zA-Z0-9_-]/g, "_");
}

function zodIssueCode(issue: ZodIssue): string {
  switch (issue.code) {
    case "too_small":
      return "TOO_SHORT";
    case "too_big":
      return "TOO_LONG";
    case "invalid_type":
      return "INVALID_TYPE";
    case "invalid_value":
      return "INVALID_CHOICE";
    case "invalid_format": {
      const format = "format" in issue ? issue.format : undefined;
      if (format === "url") return "INVALID_URL";
      if (format === "uuid") return "INVALID_ID";
      return "INVALID";
    }
    default:
      return "INVALID";
  }
}
