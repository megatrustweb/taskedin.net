import { BadRequestException } from "@nestjs/common";
import type { ValidationError } from "class-validator";

export interface SafeValidationIssue {
  code: string;
  path: string;
}

const CONSTRAINT_CODES: Readonly<Record<string, string>> = {
  isDefined: "REQUIRED",
  isNotEmpty: "REQUIRED",
  minLength: "TOO_SHORT",
  maxLength: "TOO_LONG",
  arrayMaxSize: "TOO_LONG",
  isString: "INVALID_TYPE",
  isBoolean: "INVALID_TYPE",
  isInt: "INVALID_TYPE",
  isObject: "INVALID_TYPE",
  isArray: "INVALID_TYPE",
  isIn: "INVALID_CHOICE",
  isPastPublicationDate: "PAST_TIMESTAMP_REQUIRED",
  isUuid: "INVALID_ID",
  isUrl: "INVALID_URL"
};

export function flattenValidationErrors(errors: readonly ValidationError[]): SafeValidationIssue[] {
  const issues: SafeValidationIssue[] = [];
  const seen = new Set<string>();

  const visit = (error: ValidationError, parentPath: string): void => {
    const path = parentPath ? `${parentPath}.${error.property}` : error.property;

    for (const constraint of Object.keys(error.constraints ?? {})) {
      const code = CONSTRAINT_CODES[constraint] ?? "INVALID";
      const identity = `${path}\u0000${code}`;
      if (!seen.has(identity)) {
        seen.add(identity);
        issues.push({ code, path });
      }
    }

    for (const child of error.children ?? []) visit(child, path);
  };

  for (const error of errors) visit(error, "");
  return issues;
}

export function safeValidationException(errors: readonly ValidationError[]): BadRequestException {
  return new BadRequestException({
    code: "VALIDATION_FAILED",
    message: "Review the highlighted fields.",
    issues: flattenValidationErrors(errors)
  });
}
