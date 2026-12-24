import { BadRequestException } from "@nestjs/common";
import {
  publicFeatureDetailContentSchemaByPreset,
  type PublicFeatureDetailPreset
} from "@taskedin/shared-types-validation";

export interface NormalizedFeatureDetailContent {
  contentAr: Record<string, unknown>;
  contentEn: Record<string, unknown>;
}

const rendererByPreset = {
  featureDetailHero: "feature_detail_hero",
  featureDetailProblem: "problem_solved",
  featureDetailProcess: "how_it_works",
  featureDetailBenefits: "benefits",
  featureDetailMedia: "media_gallery",
  featureDetailRelated: "feature_listing",
  featureDetailCta: "cta_banner"
} satisfies Record<PublicFeatureDetailPreset, string>;

function isFeatureDetailPreset(value: string): value is PublicFeatureDetailPreset {
  return Object.hasOwn(publicFeatureDetailContentSchemaByPreset, value);
}

function assertSynchronized(arabic: unknown, english: unknown): void {
  if (JSON.stringify(arabic) !== JSON.stringify(english)) {
    throw new BadRequestException(
      "Feature Detail item IDs, ordering, icons, colors, media, and destinations must stay synchronized."
    );
  }
}

function sharedFields(
  preset: PublicFeatureDetailPreset,
  content: Record<string, unknown>
): unknown {
  const repeated = (field: string, fields: readonly string[]): Record<string, unknown>[] => {
    const items = content[field] as Record<string, unknown>[];
    return items.map((item) => Object.fromEntries(fields.map((key) => [key, item[key] ?? ""])));
  };

  switch (preset) {
    case "featureDetailHero":
    case "featureDetailCta":
      return repeated("trustItems", ["id", "iconKey", "iconColor"]);
    case "featureDetailProblem":
      return repeated("problems", ["id", "iconKey", "iconColor", "showBorderGlow"]);
    case "featureDetailProcess":
      return repeated("steps", ["id"]);
    case "featureDetailBenefits":
      return {
        benefits: repeated("benefits", ["id", "iconKey", "iconColor"]),
        teamUseCases: repeated("teamUseCases", ["id", "iconKey", "iconColor"])
      };
    case "featureDetailMedia":
      return repeated("mediaItems", [
        "id",
        "mediaId",
        "actionPageId",
        "actionLink",
        "actionExternalLinkKey",
        "openInNewTab"
      ]);
    case "featureDetailRelated":
      return {};
  }
}

export function normalizeFeatureDetailSectionContent(input: {
  rendererKey: string;
  preset: string;
  contentAr: Record<string, unknown>;
  contentEn: Record<string, unknown>;
}): NormalizedFeatureDetailContent | null {
  if (!isFeatureDetailPreset(input.preset)) return null;
  if (rendererByPreset[input.preset] !== input.rendererKey) return null;

  const schema = publicFeatureDetailContentSchemaByPreset[input.preset] as {
    safeParse(
      value: unknown
    ): { success: true; data: Record<string, unknown> } | { success: false };
  };
  const arabic = schema.safeParse(input.contentAr);
  const english = schema.safeParse(input.contentEn);
  if (!arabic.success || !english.success) {
    throw new BadRequestException(`Invalid bilingual ${input.preset} content.`);
  }

  assertSynchronized(
    sharedFields(input.preset, arabic.data),
    sharedFields(input.preset, english.data)
  );
  return { contentAr: arabic.data, contentEn: english.data };
}
