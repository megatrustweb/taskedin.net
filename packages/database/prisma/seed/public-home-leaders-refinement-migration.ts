import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";

type JsonPrimitive = boolean | number | string | null;
type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
type JsonObject = { [key: string]: JsonValue };

type MigrationResult = PublicHomeBatch1WidgetState & { changed: boolean };

export const publicHomeLeadersRefinementMigrationKey = "publicHomeLeadersRefinementV1";
export const legacyLeadersMediaStorageKey =
  "public-design/0a68d7a5c1312562e0cc94a7dd4338672ea8a3cd88394a6aaf150df675dafb92.png";

export const leadersDescriptionEn =
  "See what is moving, what is blocked, and where leadership attention matters—without chasing status updates. Taskedin connects goals, work, and reporting in one clear operational view.";
export const leadersDescriptionAr =
  "تابع ما يتقدم، وما تعطل، وأين يحتاج الفريق إلى قرار قيادي—دون ملاحقة تحديثات الحالة. يجمع Taskedin الأهداف والعمل والتقارير في رؤية تشغيلية واحدة وواضحة.";

const legacyBenefitsEn: JsonObject[] = [
  {
    description: "Get instant visibility into what's done, what's late, and what needs attention."
  },
  { description: "Eliminate status meetings - dashboards replace manual check-ins." },
  { description: "Hold your team accountable with automatic escalation and reminders." },
  { description: "Align strategy with execution through OKR-linked task boards." }
];
const legacyBenefitsAr: JsonObject[] = [
  { description: "اعرف فورًا ما اكتمل وما تأخر وما يحتاج إلى انتباه." },
  { description: "قلّل اجتماعات الحالة واستبدلها بلوحات متابعة واضحة." },
  { description: "عزّز مساءلة الفريق بالتذكيرات والتصعيد المنظم." },
  { description: "اربط الاستراتيجية بالتنفيذ عبر لوحات مهام مرتبطة بالأهداف." }
];

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

function sameStrings(actual: readonly string[], expected: readonly string[]) {
  return (
    actual.length === expected.length && actual.every((value, index) => value === expected[index])
  );
}

function sameJson(actual: JsonValue | undefined, expected: JsonValue): boolean {
  if (Array.isArray(expected)) {
    return (
      Array.isArray(actual) &&
      actual.length === expected.length &&
      expected.every((value, index) => sameJson(actual[index], value))
    );
  }
  if (typeof expected === "object" && expected !== null) {
    if (typeof actual !== "object" || actual === null || Array.isArray(actual)) return false;
    const actualKeys = Object.keys(actual).sort();
    const expectedKeys = Object.keys(expected).sort();
    return (
      sameStrings(actualKeys, expectedKeys) &&
      expectedKeys.every((key) => sameJson(actual[key], expected[key]!))
    );
  }
  return actual === expected;
}

function preset(config: JsonObject) {
  return stringValue(objectValue(config.presentation).preset);
}

function recognizedLeadersContent(contentEn: JsonObject, contentAr: JsonObject) {
  return (
    (stringValue(contentEn.eyebrow) === "FOR LEADERS" &&
      stringValue(contentAr.eyebrow) === "للقادة") ||
    (stringValue(contentEn.title) === "Designed for Decision Makers" &&
      stringValue(contentAr.title) === "مصمم لصنّاع القرار")
  );
}

function migrateLocalizedContent(
  content: JsonObject,
  legacy: Readonly<{
    benefits: JsonObject[];
    primaryCtaLabel: string;
    title: string;
  }>,
  replacement: Readonly<{
    description: string;
    primaryCtaLabel: string;
    secondaryCtaLabel: string;
    title: string;
  }>
) {
  if (stringValue(content.title) === legacy.title) content.title = replacement.title;
  if (!("description" in content)) content.description = replacement.description;
  if (sameJson(content.benefits, legacy.benefits)) content.benefits = [];
  if (stringValue(content.primaryCtaLabel) === legacy.primaryCtaLabel) {
    content.primaryCtaLabel = replacement.primaryCtaLabel;
  }
  if (!("secondaryCtaLabel" in content)) {
    content.secondaryCtaLabel = replacement.secondaryCtaLabel;
  }
}

export function migratePublicHomeLeadersRefinementV1(
  current: PublicHomeBatch1WidgetState,
  approvedMediaId: string,
  previousSeedMediaId = ""
): MigrationResult {
  const config = structuredClone(current.config);
  const contentAr = structuredClone(current.contentAr);
  const contentEn = structuredClone(current.contentEn);
  const migrations = objectValue(config.seedMigrations);

  if (
    current.key !== "benefits" ||
    preset(config) !== "editorialFeature" ||
    migrations[publicHomeLeadersRefinementMigrationKey] === true
  ) {
    return { changed: false, config, contentAr, contentEn, key: current.key };
  }

  if (recognizedLeadersContent(contentEn, contentAr)) {
    migrateLocalizedContent(
      contentEn,
      {
        benefits: legacyBenefitsEn,
        primaryCtaLabel: "See How It Works",
        title: "Designed for Decision Makers"
      },
      {
        description: leadersDescriptionEn,
        primaryCtaLabel: "Get Started Free",
        secondaryCtaLabel: "Explore Features",
        title: "Turn strategy into visible, accountable execution"
      }
    );
    migrateLocalizedContent(
      contentAr,
      {
        benefits: legacyBenefitsAr,
        primaryCtaLabel: "اكتشف طريقة العمل",
        title: "مصمم لصنّاع القرار"
      },
      {
        description: leadersDescriptionAr,
        primaryCtaLabel: "ابدأ مجانًا",
        secondaryCtaLabel: "استكشف المميزات",
        title: "حوّل الاستراتيجية إلى تنفيذ واضح ومسؤول"
      }
    );

    const currentMediaId = stringValue(config.mediaId);
    const approvedId = approvedMediaId.trim();
    const previousId = previousSeedMediaId.trim();
    if (
      approvedId &&
      ((previousId && currentMediaId === previousId) || (!("mediaId" in config) && !currentMediaId))
    ) {
      config.mediaId = approvedId;
    }
    if (!("primaryCtaExternalLinkKey" in config) && !("primaryCtaLink" in config)) {
      config.primaryCtaExternalLinkKey = "free_trial";
    }
    if (!("secondaryCtaExternalLinkKey" in config) && !("secondaryCtaLink" in config)) {
      config.secondaryCtaLink = "/features";
    }
  }

  config.seedMigrations = {
    ...migrations,
    [publicHomeLeadersRefinementMigrationKey]: true
  };
  return { changed: true, config, contentAr, contentEn, key: current.key };
}
