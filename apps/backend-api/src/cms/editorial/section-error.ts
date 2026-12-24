import { BadRequestException } from "@nestjs/common";
import {
  safeSectionValidationException,
  type SafeSectionValidationIssue
} from "../shared/section-validation-error.js";
export function withSectionId(error: unknown, id: string): never {
  if (error instanceof BadRequestException) {
    const response = error.getResponse() as {
      code?: string;
      issues?: SafeSectionValidationIssue[];
    };
    if (response.code && Array.isArray(response.issues))
      throw safeSectionValidationException(
        response.code,
        response.issues.map((issue) => ({ ...issue, sectionId: id }))
      );
  }
  throw error;
}
