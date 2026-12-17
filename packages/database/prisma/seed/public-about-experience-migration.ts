import { timelineV4ContentMatches } from "./public-about-timeline-v4.js";

type JsonObject = Record<string, unknown>;

export type PublicAboutExperienceWidgetState = {
  config: JsonObject;
  contentAr: JsonObject;
  contentEn: JsonObject;
  key: string;
};

type MigrationResult = PublicAboutExperienceWidgetState & { changed: boolean };

export const publicAboutExperienceV2MigrationKey = "publicAboutExperienceV2";
export const publicAboutExperienceCopyV3MigrationKey = "publicAboutExperienceCopyV3";
export const publicAboutTimelineV4MigrationKey = "publicAboutTimelineV4";
export const publicAboutTimelineV5MigrationKey = "publicAboutTimelineV5";

const previousResultsDescriptionEn =
  "Taskedin is designed to improve how work is understood and followed—without publishing unapproved numerical claims.";
const previousResultsDescriptionAr =
  "صُمم Taskedin لتحسين فهم العمل ومتابعته دون نشر مؤشرات رقمية غير معتمدة.";

type LegacyItem = {
  description?: string;
  id: string;
  label?: string;
  title: string;
  value?: string;
};

const previousTimelineV3 = {
  ar: {
    description:
      "يتشكل Taskedin حول هدف عملي واحد: مساعدة الفرق على الحفاظ على السياق من الاحتياج إلى التنفيذ ثم إلى القرارات المسؤولة.",
    eyebrow: "رحلة Taskedin",
    steps: [
      {
        id: "operational-need",
        label: "01 · الاحتياج التشغيلي",
        title: "اجمع العمل المتفرق في رؤية واحدة",
        description:
          "اجمع المهام والمسؤولين والمواعيد والتحديثات في مساحة تشغيلية واحدة ليعرف الفريق ما يحتاج إلى الانتباه."
      },
      {
        id: "arabic-foundation",
        label: "02 · أساس عربي أولاً",
        title: "اجعل مساحة العمل أقرب إلى الفريق",
        description:
          "ادعم تجربتين عربية وإنجليزية تُدار كل منهما بصورة مستقلة للفرق التي تعمل باللغتين."
      },
      {
        id: "structured-work",
        label: "03 · المهام والمسؤوليات",
        title: "امنح كل مسؤولية صاحبًا واضحًا",
        description: "نظّم الأولويات والاعتماديات والمواعيد والتقدم ليبقى التنفيذ اليومي مفهومًا."
      },
      {
        id: "meeting-action",
        label: "04 · من الاجتماعات إلى التنفيذ",
        title: "حوّل القرارات إلى متابعة مسؤولة",
        description:
          "وثّق نتائج الاجتماعات وأسند الخطوات التالية واحتفظ بالإجراءات مرتبطة بالسياق الذي أنشأها."
      },
      {
        id: "accountability",
        label: "05 · رؤية الأداء",
        title: "شاهد التقدم في سياقه الصحيح",
        description:
          "اربط العمل اليومي بالمؤشرات والتقارير التي تساعد المديرين على فهم الحركة والضغط والمخاطر."
      },
      {
        id: "decision-clarity",
        label: "06 · وضوح القرار",
        title: "حوّل الإشارات الحية إلى القرار التالي",
        description:
          "اجمع الحالة والأحمال والمعوقات والنتائج حتى يتخذ القادة قراراتهم دون إعادة بناء الصورة يدويًا."
      },
      {
        id: "connected-operations",
        label: "07 · تشغيل مترابط",
        title: "حافظ على إيقاع تشغيلي مترابط",
        description:
          "وحّد المهام والاجتماعات والتقارير والمساءلة في نظام ينمو مع طريقة عمل المؤسسة."
      }
    ],
    title: "رحلة نحو تشغيل أكثر وضوحًا"
  },
  en: {
    description:
      "Taskedin is shaped around one practical goal: help teams carry context from a need, through execution, into accountable decisions.",
    eyebrow: "THE TASKEDIN JOURNEY",
    steps: [
      {
        id: "operational-need",
        label: "01 · THE OPERATIONAL NEED",
        title: "Bring scattered work into view",
        description:
          "Gather tasks, owners, deadlines, and updates in one operational space so the team can see what needs attention."
      },
      {
        id: "arabic-foundation",
        label: "02 · ARABIC-FIRST FOUNDATION",
        title: "Make the workspace feel native",
        description:
          "Support independently managed Arabic and English experiences for teams that operate across both languages."
      },
      {
        id: "structured-work",
        label: "03 · TASKS & OWNERSHIP",
        title: "Give every responsibility a clear owner",
        description:
          "Structure priorities, dependencies, due dates, and progress so everyday execution stays understandable."
      },
      {
        id: "meeting-action",
        label: "04 · MEETINGS TO ACTION",
        title: "Carry decisions into accountable follow-up",
        description:
          "Document meeting outcomes, assign next steps, and keep actions connected to the context that created them."
      },
      {
        id: "accountability",
        label: "05 · PERFORMANCE VISIBILITY",
        title: "See progress with the right context",
        description:
          "Connect daily work to indicators and reports that help managers understand movement, pressure, and risk."
      },
      {
        id: "decision-clarity",
        label: "06 · DECISION CLARITY",
        title: "Turn live signals into the next decision",
        description:
          "Bring status, workload, blockers, and outcomes together so leaders can act without rebuilding the picture manually."
      },
      {
        id: "connected-operations",
        label: "07 · CONNECTED OPERATIONS",
        title: "Keep the operating rhythm connected",
        description:
          "Unify tasks, meetings, reporting, and accountability in a system that can grow with the way the organization works."
      }
    ],
    title: "A journey toward clearer operations"
  }
} as const;

const legacyCollections: Record<
  string,
  Readonly<{
    ar: readonly LegacyItem[];
    en: readonly LegacyItem[];
    key: string;
    titleAr: string;
    titleEn: string;
  }>
> = {
  aboutOriginTimeline: {
    key: "steps",
    titleEn: "Where Taskedin Started",
    titleAr: "كيف بدأ Taskedin",
    en: [
      {
        id: "need",
        title: "Make work visible",
        description: "Bring tasks, owners, deadlines, and updates into one operational view."
      },
      {
        id: "direction",
        title: "Connect action to decisions",
        description: "Turn meetings and follow-up into documented, trackable work."
      },
      {
        id: "platform",
        title: "Support Arabic-first operations",
        description: "Give teams a bilingual system for execution, reporting, and accountability."
      }
    ],
    ar: [
      {
        id: "need",
        title: "إظهار العمل بوضوح",
        description: "جمع المهام والمسؤولين والمواعيد والتحديثات في رؤية تشغيلية واحدة."
      },
      {
        id: "direction",
        title: "ربط القرارات بالتنفيذ",
        description: "تحويل الاجتماعات والمتابعة إلى عمل موثق وقابل للتتبع."
      },
      {
        id: "platform",
        title: "دعم التشغيل العربي أولاً",
        description: "منح الفرق نظامًا ثنائي اللغة للتنفيذ والتقارير والمساءلة."
      }
    ]
  },
  aboutCapabilities: {
    key: "cards_grid",
    titleEn: "What teams can manage with Taskedin",
    titleAr: "ما الذي يمكن للفرق إدارته عبر Taskedin",
    en: [
      { id: "tasks", title: "Tasks and responsibilities" },
      { id: "projects", title: "Projects and workspaces" },
      { id: "performance", title: "Team performance" },
      { id: "meetings", title: "Meetings and decisions" },
      { id: "files", title: "Files and updates" },
      { id: "reports", title: "Dashboards and reports" },
      { id: "goals", title: "Goals and progress" },
      { id: "bilingual-operations", title: "Bilingual operations" }
    ],
    ar: [
      { id: "tasks", title: "المهام والمسؤوليات" },
      { id: "projects", title: "المشاريع ومساحات العمل" },
      { id: "performance", title: "أداء الفريق" },
      { id: "meetings", title: "الاجتماعات والقرارات" },
      { id: "files", title: "الملفات والتحديثات" },
      { id: "reports", title: "لوحات المعلومات والتقارير" },
      { id: "goals", title: "الأهداف والتقدم" },
      { id: "bilingual-operations", title: "تشغيل ثنائي اللغة" }
    ]
  },
  aboutResults: {
    key: "cards_grid",
    titleEn: "Results teams should be able to notice",
    titleAr: "نتائج يمكن للفرق ملاحظتها",
    en: [
      { id: "ownership", title: "Clearer ownership", value: "TBD" },
      { id: "visibility", title: "Better visibility", value: "TBD" },
      { id: "follow-up", title: "Stronger follow-up", value: "TBD" },
      { id: "decisions", title: "More informed decisions", value: "TBD" }
    ],
    ar: [
      { id: "ownership", title: "مسؤولية أوضح", value: "TBD" },
      { id: "visibility", title: "رؤية أفضل", value: "TBD" },
      { id: "follow-up", title: "متابعة أقوى", value: "TBD" },
      { id: "decisions", title: "قرارات أكثر وعيًا", value: "TBD" }
    ]
  },
  aboutBrands: {
    key: "logos",
    titleEn: "Approved customer logos will appear here",
    titleAr: "ستظهر شعارات العملاء المعتمدة هنا",
    en: [],
    ar: []
  }
};

function objectFrom(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonObject) : {};
}

function presetFrom(config: JsonObject) {
  const preset = objectFrom(config.presentation).preset;
  return typeof preset === "string" ? preset : "";
}

function collectionMatches(content: JsonObject, key: string, expected: readonly LegacyItem[]) {
  const collection = content[key];
  if (!Array.isArray(collection) || collection.length !== expected.length) return false;
  return collection.every((value, index) => {
    const item = objectFrom(value);
    const legacy = expected[index];
    if (!legacy || item.id !== legacy.id || item.title !== legacy.title) return false;
    if (legacy.label !== undefined && item.label !== legacy.label) return false;
    if (legacy.value !== undefined && item.value !== legacy.value) return false;
    return (
      legacy.description === undefined ||
      item.description === undefined ||
      item.description === legacy.description
    );
  });
}

function timelineV3ContentMatches(content: JsonObject, language: "ar" | "en") {
  const previous = previousTimelineV3[language];
  const steps = Array.isArray(content.steps) ? content.steps : [];
  const contentKeys = new Set(["description", "eyebrow", "steps", "title"]);
  const stepKeys = new Set(["description", "id", "imageMediaId", "label", "mediaId", "title"]);
  return (
    Object.keys(content).every((key) => contentKeys.has(key)) &&
    content.eyebrow === previous.eyebrow &&
    content.title === previous.title &&
    content.description === previous.description &&
    steps.length === previous.steps.length &&
    steps.every((step, index) => {
      const item = objectFrom(step);
      const expected = previous.steps[index];
      return (
        Boolean(expected) &&
        Object.keys(item).every((key) => stepKeys.has(key)) &&
        item.id === expected?.id &&
        item.label === expected.label &&
        item.title === expected.title &&
        item.description === expected.description
      );
    })
  );
}

function preserveTimelineMedia(
  currentContent: JsonObject,
  desiredContent: JsonObject,
  preserveExistingMediaState = false
) {
  const currentSteps = Array.isArray(currentContent.steps) ? currentContent.steps : [];
  const currentById = new Map(
    currentSteps.map((step) => {
      const item = objectFrom(step);
      return [typeof item.id === "string" ? item.id : "", item] as const;
    })
  );
  const desiredSteps = Array.isArray(desiredContent.steps) ? desiredContent.steps : [];
  return {
    ...desiredContent,
    steps: desiredSteps.map((step) => {
      const desiredItem = objectFrom(step);
      const currentItem = currentById.get(typeof desiredItem.id === "string" ? desiredItem.id : "");
      if (!currentItem) return desiredItem;
      const mergedItem = { ...desiredItem };
      if (preserveExistingMediaState) {
        delete mergedItem.imageMediaId;
        delete mergedItem.mediaId;
      }
      return {
        ...mergedItem,
        ...(typeof currentItem.imageMediaId === "string"
          ? { imageMediaId: currentItem.imageMediaId }
          : {}),
        ...(typeof currentItem.mediaId === "string" ? { mediaId: currentItem.mediaId } : {})
      };
    })
  };
}

function hasMigrationMarker(config: JsonObject) {
  return objectFrom(config.seedMigrations)[publicAboutExperienceV2MigrationKey] === true;
}

export function migratePublicAboutExperienceV2(
  current: PublicAboutExperienceWidgetState,
  desired: PublicAboutExperienceWidgetState
): MigrationResult {
  if (hasMigrationMarker(current.config)) return { ...current, changed: false };
  const preset = presetFrom(current.config);
  const desiredPreset = presetFrom(desired.config);
  const legacy = legacyCollections[preset];
  if (!legacy || preset !== desiredPreset || current.key !== desired.key) {
    return { ...current, changed: false };
  }
  if (
    current.contentEn.title !== legacy.titleEn ||
    current.contentAr.title !== legacy.titleAr ||
    !collectionMatches(current.contentEn, legacy.key, legacy.en) ||
    !collectionMatches(current.contentAr, legacy.key, legacy.ar)
  ) {
    return { ...current, changed: false };
  }

  const currentPresentation = objectFrom(current.config.presentation);
  const desiredPresentation = objectFrom(desired.config.presentation);
  const presentation =
    preset === "aboutCapabilities" && currentPresentation.layout === "carousel"
      ? { ...currentPresentation, layout: desiredPresentation.layout ?? "grid" }
      : currentPresentation;

  return {
    ...current,
    changed: true,
    config: {
      ...current.config,
      presentation,
      seedMigrations: {
        ...objectFrom(current.config.seedMigrations),
        [publicAboutExperienceV2MigrationKey]: true
      }
    },
    contentAr: desired.contentAr,
    contentEn: desired.contentEn
  };
}

function migratePublicAboutExperienceCopyV3(
  current: PublicAboutExperienceWidgetState,
  desired: PublicAboutExperienceWidgetState
): MigrationResult {
  const migrations = objectFrom(current.config.seedMigrations);
  if (migrations[publicAboutExperienceCopyV3MigrationKey] === true) {
    return { ...current, changed: false };
  }
  if (
    presetFrom(current.config) !== "aboutResults" ||
    presetFrom(desired.config) !== "aboutResults" ||
    current.key !== desired.key
  ) {
    return { ...current, changed: false };
  }

  const descriptionEn = current.contentEn.description;
  const descriptionAr = current.contentAr.description;
  const desiredDescriptionEn = desired.contentEn.description;
  const desiredDescriptionAr = desired.contentAr.description;
  const isPreviousSeedCopy =
    descriptionEn === previousResultsDescriptionEn &&
    descriptionAr === previousResultsDescriptionAr;
  const isCurrentSeedCopy =
    descriptionEn === desiredDescriptionEn && descriptionAr === desiredDescriptionAr;
  if (!isPreviousSeedCopy && !isCurrentSeedCopy) return { ...current, changed: false };

  return {
    ...current,
    changed: true,
    config: {
      ...current.config,
      seedMigrations: {
        ...migrations,
        [publicAboutExperienceCopyV3MigrationKey]: true
      }
    },
    contentAr: isPreviousSeedCopy
      ? { ...current.contentAr, description: desiredDescriptionAr }
      : current.contentAr,
    contentEn: isPreviousSeedCopy
      ? { ...current.contentEn, description: desiredDescriptionEn }
      : current.contentEn
  };
}

function migratePublicAboutTimelineV4(
  current: PublicAboutExperienceWidgetState,
  desired: PublicAboutExperienceWidgetState
): MigrationResult {
  const migrations = objectFrom(current.config.seedMigrations);
  if (migrations[publicAboutTimelineV4MigrationKey] === true) {
    return { ...current, changed: false };
  }
  if (
    presetFrom(current.config) !== "aboutOriginTimeline" ||
    presetFrom(desired.config) !== "aboutOriginTimeline" ||
    current.key !== desired.key ||
    !timelineV3ContentMatches(current.contentEn, "en") ||
    !timelineV3ContentMatches(current.contentAr, "ar")
  ) {
    return { ...current, changed: false };
  }

  return {
    ...current,
    changed: true,
    config: {
      ...current.config,
      seedMigrations: {
        ...migrations,
        [publicAboutTimelineV4MigrationKey]: true
      }
    },
    contentAr: preserveTimelineMedia(current.contentAr, desired.contentAr),
    contentEn: preserveTimelineMedia(current.contentEn, desired.contentEn)
  };
}

function migratePublicAboutTimelineV5(
  current: PublicAboutExperienceWidgetState,
  desired: PublicAboutExperienceWidgetState
): MigrationResult {
  const migrations = objectFrom(current.config.seedMigrations);
  if (migrations[publicAboutTimelineV5MigrationKey] === true) {
    return { ...current, changed: false };
  }
  if (
    presetFrom(current.config) !== "aboutOriginTimeline" ||
    presetFrom(desired.config) !== "aboutOriginTimeline" ||
    current.key !== desired.key ||
    !timelineV4ContentMatches(current.contentEn, "en") ||
    !timelineV4ContentMatches(current.contentAr, "ar")
  ) {
    return { ...current, changed: false };
  }

  return {
    ...current,
    changed: true,
    config: {
      ...current.config,
      seedMigrations: {
        ...migrations,
        [publicAboutTimelineV5MigrationKey]: true
      }
    },
    contentAr: preserveTimelineMedia(current.contentAr, desired.contentAr, true),
    contentEn: preserveTimelineMedia(current.contentEn, desired.contentEn, true)
  };
}

export function migratePublicAboutExperience(
  current: PublicAboutExperienceWidgetState,
  desired: PublicAboutExperienceWidgetState
): MigrationResult {
  const v2 = migratePublicAboutExperienceV2(current, desired);
  const v3 = migratePublicAboutExperienceCopyV3(v2, desired);
  const v4 = migratePublicAboutTimelineV4(v3, desired);
  const v5 = migratePublicAboutTimelineV5(v4, desired);
  return { ...v5, changed: v2.changed || v3.changed || v4.changed || v5.changed };
}
