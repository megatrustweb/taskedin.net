import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";

type JsonValue = boolean | number | string | null | JsonObject | JsonValue[];
type JsonObject = { [key: string]: JsonValue };
type MigrationResult = PublicHomeBatch1WidgetState & { changed: boolean };

export const publicHomeDownloadCtaV2MigrationKey = "publicHomeDownloadCtaV2";
export const publicHomeDownloadCtaV3MigrationKey = "publicHomeDownloadCtaV3";

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

function withoutLegacyVisual(content: JsonObject, language: "ar" | "en") {
  const next = Object.fromEntries(
    Object.entries(content).filter(([key]) => key !== "visual")
  ) as JsonObject;
  const fallbackAlt =
    language === "ar"
      ? "مساحة عمل Taskedin معروضة على سطح المكتب والحاسوب والجهاز اللوحي والجوال."
      : "Taskedin workspace shown across desktop, laptop, tablet, and mobile devices.";
  return {
    ...next,
    ...(stringValue(content.mediaAlt) ? {} : { mediaAlt: fallbackAlt })
  };
}

function upgradedSupportNote(content: JsonObject, language: "ar" | "en") {
  const current = stringValue(content.supportNote);
  const legacy =
    language === "ar"
      ? "بانتظار إعداد رابط الدعم الخارجي الرسمي."
      : "TBD - External support link to be configured";
  if (current && current !== legacy) return content;
  return {
    ...content,
    supportNote:
      language === "ar"
        ? "احصل على إرشادات للمنتج ومساعدة في الإعداد وإجابات وقتما تحتاجها."
        : "Get product guidance, setup help, and answers when you need them."
  };
}

function migratedPresentation(config: JsonObject) {
  const presentation = objectValue(config.presentation);
  return {
    ...presentation,
    background: "none"
  };
}

export function migratePublicHomeDownloadCtaV2(
  current: PublicHomeBatch1WidgetState,
  mediaIds: Readonly<{
    devicesMediaId: string;
  }>
): MigrationResult {
  const presentation = objectValue(current.config.presentation);
  const migrations = objectValue(current.config.seedMigrations);
  const storeDownload =
    current.key === "app_store_links" && presentation.preset === "storeDownload";
  const cta = current.key === "cta_banner" && presentation.preset === "default";
  if ((!storeDownload && !cta) || migrations[publicHomeDownloadCtaV2MigrationKey] === true) {
    return { ...current, changed: false };
  }

  if (storeDownload) {
    return {
      ...current,
      changed: true,
      config: {
        ...current.config,
        ...(stringValue(current.config.mediaId) ? {} : { mediaId: mediaIds.devicesMediaId }),
        presentation: migratedPresentation(current.config),
        seedMigrations: { ...migrations, [publicHomeDownloadCtaV2MigrationKey]: true }
      },
      contentAr: withoutLegacyVisual(current.contentAr, "ar"),
      contentEn: withoutLegacyVisual(current.contentEn, "en")
    };
  }

  return {
    ...current,
    changed: true,
    config: {
      ...current.config,
      ...(stringValue(current.config.primaryCtaPageId) ||
      stringValue(current.config.primaryCtaExternalLinkKey)
        ? {}
        : { primaryCtaLink: "/contact-us" }),
      presentation: migratedPresentation(current.config),
      seedMigrations: { ...migrations, [publicHomeDownloadCtaV2MigrationKey]: true }
    },
    contentAr: upgradedSupportNote(current.contentAr, "ar"),
    contentEn: upgradedSupportNote(current.contentEn, "en")
  };
}

export function migratePublicHomeDownloadCtaV3(
  current: PublicHomeBatch1WidgetState
): MigrationResult {
  const presentation = objectValue(current.config.presentation);
  const migrations = objectValue(current.config.seedMigrations);
  const isHomeCta = current.key === "cta_banner" && presentation.preset === "default";
  const isRecognizedConflict =
    migrations[publicHomeDownloadCtaV2MigrationKey] === true &&
    stringValue(current.config.primaryCtaExternalLinkKey) === "app_support_form" &&
    stringValue(current.config.primaryCtaLink) === "/contact-us" &&
    !stringValue(current.config.primaryCtaPageId);
  if (
    !isHomeCta ||
    migrations[publicHomeDownloadCtaV3MigrationKey] === true ||
    !isRecognizedConflict
  ) {
    return { ...current, changed: false };
  }

  const config = { ...current.config };
  delete config.primaryCtaLink;
  return {
    ...current,
    changed: true,
    config: {
      ...config,
      seedMigrations: { ...migrations, [publicHomeDownloadCtaV3MigrationKey]: true }
    }
  };
}
