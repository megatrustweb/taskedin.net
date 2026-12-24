import { BadRequestException } from "@nestjs/common";
import {
  publicNavigationMetadataSchema,
  type PublicNavigationMetadata
} from "@taskedin/shared-types-validation";

export function normalizeNavigationMetadata(input: unknown): PublicNavigationMetadata {
  const parsed = publicNavigationMetadataSchema.safeParse(input);
  if (!parsed.success || parsed.data.footerOnly) {
    throw new BadRequestException("Invalid public navigation metadata.");
  }
  return parsed.data;
}
