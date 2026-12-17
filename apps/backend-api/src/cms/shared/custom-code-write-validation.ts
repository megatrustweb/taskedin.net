import { BadRequestException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import { validateCustomCodePolicy } from "@taskedin/cms-page-builder-engine";
import { customCodeWriteSchema, type CustomCodeWrite } from "@taskedin/shared-types-validation";

import { customCodeAuditMetadata, type CustomCodeAuditMetadata } from "./custom-code-audit.js";

export interface CustomCodeWriteInput {
  contentAr: Record<string, unknown>;
  contentEn: Record<string, unknown>;
  config?: Record<string, unknown> | null;
}

export interface ValidatedCustomCodeWrite {
  contentAr: Prisma.InputJsonObject;
  contentEn: Prisma.InputJsonObject;
  config: Prisma.InputJsonObject;
  auditMetadata: CustomCodeAuditMetadata;
}

interface SafeCustomCodeIssue {
  code: string;
  field: string;
  message: string;
}

export function validateCustomCodeWrite(input: CustomCodeWriteInput): ValidatedCustomCodeWrite {
  const parsed = customCodeWriteSchema.safeParse({
    contentAr: input.contentAr,
    contentEn: input.contentEn,
    config: input.config === undefined ? {} : input.config
  });
  if (!parsed.success) {
    throw invalidCustomCode(
      parsed.error.issues.map((issue) => ({
        code: "CUSTOM_CODE_FIELD_INVALID",
        field: issue.path.map(String).join("."),
        message: issue.message
      }))
    );
  }

  const policy = validateCustomCodePolicy(parsed.data);
  if (!policy.success) throw invalidCustomCode(policy.issues);
  return normalizedCustomCode(policy.data);
}

function normalizedCustomCode(source: CustomCodeWrite): ValidatedCustomCodeWrite {
  return {
    contentAr: source.contentAr as Prisma.InputJsonObject,
    contentEn: source.contentEn as Prisma.InputJsonObject,
    config: source.config as Prisma.InputJsonObject,
    auditMetadata: customCodeAuditMetadata(source)
  };
}

function invalidCustomCode(issues: readonly SafeCustomCodeIssue[]): BadRequestException {
  return new BadRequestException({
    code: "CUSTOM_CODE_VALIDATION_FAILED",
    message: "Custom code contains invalid or unsafe fields.",
    issues
  });
}
