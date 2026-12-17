import { access } from "node:fs/promises";

import { resolveLocalMediaFilePath } from "../media/local-media-paths.js";
import {
  hasMeaningfulCustomCodeHtml,
  validateCustomCodePolicy
} from "@taskedin/cms-page-builder-engine";
import {
  CUSTOM_CODE_MAX_INSTANCES,
  CUSTOM_CODE_RENDERER_KEY,
  customCodeWriteSchema,
  type PagePurpose
} from "@taskedin/shared-types-validation";

type LocalMediaPathOptions = NonNullable<Parameters<typeof resolveLocalMediaFilePath>[1]>;

export interface PublicationMediaRow {
  id: string;
  publicUrl: string | null;
  storageKey: string;
  storageProvider: "LOCAL_PLACEHOLDER" | "S3";
}

async function isReadableFile(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function validatePublicMediaReadiness({
  canReadFile = isReadableFile,
  localMediaOptions,
  mediaFiles,
  mediaIds
}: {
  canReadFile?: (filePath: string) => Promise<boolean>;
  localMediaOptions?: LocalMediaPathOptions;
  mediaFiles: readonly PublicationMediaRow[];
  mediaIds: readonly string[];
}): Promise<{ missingIds: string[] }> {
  const uniqueIds = [...new Set(mediaIds)];
  const mediaById = new Map(mediaFiles.map((media) => [media.id, media]));
  const missingIds: string[] = [];

  for (const mediaId of uniqueIds) {
    const media = mediaById.get(mediaId);
    if (!media) {
      missingIds.push(mediaId);
      continue;
    }
    if (media.storageProvider !== "LOCAL_PLACEHOLDER") continue;

    let filePath: string | null;
    try {
      filePath = resolveLocalMediaFilePath(media.storageKey, localMediaOptions);
    } catch {
      missingIds.push(mediaId);
      continue;
    }
    if (!filePath || !(await canReadFile(filePath))) missingIds.push(mediaId);
  }

  return { missingIds };
}

export interface PagePurposePublicationIssue {
  code:
    | "CONTACT_FORM_SECTION_MISSING"
    | "CONTACT_REQUEST_TYPES_MISSING"
    | "BLOG_POST_RELATION_MISSING";
  message: string;
}

export interface CustomCodePublicationIssue {
  code:
    | "CUSTOM_CODE_CONTENT_REQUIRED"
    | "CUSTOM_CODE_FRAME_TITLE_REQUIRED"
    | "CUSTOM_CODE_SOURCE_INVALID"
    | "CUSTOM_CODE_INSTANCE_LIMIT";
  message: string;
  sectionId?: string;
  field?: string;
  maximum?: number;
}

export function validatePublishedCustomCodeSections(
  sections: readonly {
    id: string;
    status: string;
    rendererKey: string;
    contentAr: unknown;
    contentEn: unknown;
    config: unknown;
  }[]
): { valid: boolean; issues: CustomCodePublicationIssue[] } {
  const active = sections.filter(
    (section) => section.status === "ACTIVE" && section.rendererKey === CUSTOM_CODE_RENDERER_KEY
  );
  const issues: CustomCodePublicationIssue[] = [];
  if (active.length > CUSTOM_CODE_MAX_INSTANCES) {
    issues.push({
      code: "CUSTOM_CODE_INSTANCE_LIMIT",
      message: `A page can contain at most ${CUSTOM_CODE_MAX_INSTANCES} active custom-code sections.`,
      maximum: CUSTOM_CODE_MAX_INSTANCES
    });
  }

  for (const section of active) {
    const parsed = customCodeWriteSchema.safeParse({
      contentAr: section.contentAr,
      contentEn: section.contentEn,
      config: section.config
    });
    if (!parsed.success || !validateCustomCodePolicy(parsed.data).success) {
      issues.push({
        code: "CUSTOM_CODE_SOURCE_INVALID",
        message: "Custom-code source is invalid or unsafe.",
        sectionId: section.id
      });
      continue;
    }
    for (const language of ["contentAr", "contentEn"] as const) {
      if (!hasMeaningfulCustomCodeHtml(parsed.data[language].html)) {
        issues.push({
          code: "CUSTOM_CODE_CONTENT_REQUIRED",
          message: "Published custom-code sections require HTML in both languages.",
          sectionId: section.id,
          field: `${language}.html`
        });
      }
      if (!parsed.data[language].frameTitle.trim()) {
        issues.push({
          code: "CUSTOM_CODE_FRAME_TITLE_REQUIRED",
          message: "Published custom-code sections require accessible titles in both languages.",
          sectionId: section.id,
          field: `${language}.frameTitle`
        });
      }
    }
  }
  return { valid: issues.length === 0, issues };
}

export function validatePagePurposeReadiness(input: {
  purpose: PagePurpose | null;
  sections: readonly { status: string; rendererKey: string }[];
  hasBlogPost: boolean;
  activeRequestTypeCount: number;
}): { valid: boolean; issues: PagePurposePublicationIssue[] } {
  const issues: PagePurposePublicationIssue[] = [];
  if (input.purpose === "CONTACT") {
    const hasForm = input.sections.some(
      (section) => section.status === "ACTIVE" && section.rendererKey === "service_request_form"
    );
    if (!hasForm) {
      issues.push({
        code: "CONTACT_FORM_SECTION_MISSING",
        message: "Contact pages require an active service request form section."
      });
    }
    if (input.activeRequestTypeCount < 1) {
      issues.push({
        code: "CONTACT_REQUEST_TYPES_MISSING",
        message: "Contact pages require at least one active request type."
      });
    }
  }
  if (input.purpose === "BLOG_POST" && !input.hasBlogPost) {
    issues.push({
      code: "BLOG_POST_RELATION_MISSING",
      message: "Blog post pages require a related BlogPost record."
    });
  }
  return { valid: issues.length === 0, issues };
}
