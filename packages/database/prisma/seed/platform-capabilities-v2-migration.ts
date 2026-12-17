import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";

type JsonPrimitive = boolean | number | string | null;
type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
type JsonObject = { [key: string]: JsonValue };
type MigrationResult = PublicHomeBatch1WidgetState & { changed: boolean };

export const platformCapabilitiesV2MigrationKey = "platformCapabilitiesV2Complete";

const existingIds = [
  "capability-task-management",
  "capability-meeting-intelligence",
  "capability-performance-reports",
  "capability-accountability-engine"
] as const;

const existingCopy = {
  en: [
    {
      heading: "Task Management",
      legacyHeading: "Plan and execute every task",
      actionLink: "/features/task-execution-tracking",
      title: "Tasks",
      legacyTitle: "Task Management"
    },
    {
      heading: "Meeting Intelligence",
      legacyHeading: "Meeting Intelligence",
      actionLink: "/features/meeting-minutes",
      title: "Meetings",
      legacyTitle: "Meeting Intelligence"
    },
    {
      heading: "Performance Reports",
      legacyHeading: "Performance Reports",
      actionLink: "/features/smart-dashboards",
      title: "Reports",
      legacyTitle: "Performance Reports"
    },
    {
      heading: "Accountability Engine",
      legacyHeading: "Accountability Engine",
      actionLink: "/features/approvals",
      title: "Accountability",
      legacyTitle: "Accountability Engine"
    },
    {
      heading: "Workflow Automation",
      legacyHeading: "Automate repeatable workflows",
      actionLink: "/features",
      title: "Automation",
      legacyTitle: "Workflow Automation"
    }
  ],
  ar: [
    {
      heading: "إدارة المهام",
      legacyHeading: "خطط ونفّذ كل مهمة",
      actionLink: "/features/task-execution-tracking",
      title: "المهام",
      legacyTitle: "إدارة المهام"
    },
    {
      heading: "ذكاء الاجتماعات",
      legacyHeading: "ذكاء الاجتماعات",
      actionLink: "/features/meeting-minutes",
      title: "الاجتماعات",
      legacyTitle: "ذكاء الاجتماعات"
    },
    {
      heading: "تقارير الأداء",
      legacyHeading: "تقارير الأداء",
      actionLink: "/features/smart-dashboards",
      title: "التقارير",
      legacyTitle: "تقارير الأداء"
    },
    {
      heading: "محرك المساءلة",
      legacyHeading: "محرك المساءلة",
      actionLink: "/features/approvals",
      title: "المساءلة",
      legacyTitle: "محرك المساءلة"
    },
    {
      heading: "أتمتة سير العمل",
      legacyHeading: "أتمت سير العمل المتكرر",
      actionLink: "/features",
      title: "الأتمتة",
      legacyTitle: "أتمتة سير العمل"
    }
  ]
} as const;

const workflowAutomation = {
  en: {
    actionLabel: "Learn more",
    actionLink: "/features",
    boardTitle: "Workflow Automation",
    description: "Move routine handoffs, reminders, and follow-ups forward with clear rules.",
    heading: "Workflow Automation",
    title: "Automation"
  },
  ar: {
    actionLabel: "اعرف المزيد",
    actionLink: "/features",
    boardTitle: "أتمتة سير العمل",
    description: "حرّك عمليات التسليم والتذكيرات والمتابعات المتكررة بقواعد واضحة.",
    heading: "أتمتة سير العمل",
    title: "الأتمتة"
  }
} as const;

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}

function arrayValue(value: JsonValue | undefined): JsonObject[] {
  return Array.isArray(value) ? value.map(objectValue) : [];
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

function preset(config: JsonObject) {
  return stringValue(objectValue(config.presentation).preset);
}

function hasExpectedCards(items: readonly JsonObject[], language: keyof typeof existingCopy) {
  const copy = existingCopy[language];
  return (
    (items.length === existingIds.length || items.length === existingIds.length + 1) &&
    existingIds.every((id, index) => {
      const item = items[index];
      const expected = copy[index];
      const title = stringValue(item?.title);
      return (
        stringValue(item?.id) === id &&
        Boolean(expected) &&
        (title === expected?.legacyTitle || title === expected?.title)
      );
    }) &&
    (items.length === existingIds.length ||
      (stringValue(items[existingIds.length]?.id) === "capability-workflow-automation" &&
        (
          [
            copy[existingIds.length]?.legacyTitle ?? "",
            copy[existingIds.length]?.title ?? ""
          ] as readonly string[]
        ).includes(stringValue(items[existingIds.length]?.title))))
  );
}

function upgradeCards(
  content: JsonObject,
  language: keyof typeof workflowAutomation,
  mediaId: string
) {
  const items = arrayValue(content.featureHighlights);
  for (const [index, item] of items.entries()) {
    if (!stringValue(item.actionLabel)) item.actionLabel = workflowAutomation[language].actionLabel;
    const replacement = existingCopy[language][index];
    if (
      replacement &&
      !stringValue(item.actionPageId) &&
      !stringValue(item.actionLink) &&
      !stringValue(item.actionExternalLinkKey)
    ) {
      item.actionLink = replacement.actionLink;
    }
    if (replacement && stringValue(item.title) === replacement.legacyTitle) {
      item.title = replacement.title;
    }
    if (replacement && stringValue(item.heading) === replacement.legacyHeading) {
      item.heading = replacement.heading;
    }
  }
  if (items.length === existingIds.length) {
    items.push({
      id: "capability-workflow-automation",
      ...workflowAutomation[language],
      mediaId,
      tone: "lavender"
    });
  }
  content.featureHighlights = items;
}

export function migratePlatformCapabilitiesV2(
  current: PublicHomeBatch1WidgetState,
  approvedMediaId: string
): MigrationResult {
  const config = structuredClone(current.config);
  const contentAr = structuredClone(current.contentAr);
  const contentEn = structuredClone(current.contentEn);
  const migrations = objectValue(config.seedMigrations);
  if (
    current.key !== "feature_listing" ||
    preset(config) !== "capabilityColumns" ||
    migrations[platformCapabilitiesV2MigrationKey] === true
  ) {
    return { changed: false, config, contentAr, contentEn, key: current.key };
  }

  const mediaId = approvedMediaId.trim();
  const canUpgrade =
    hasExpectedCards(arrayValue(contentEn.featureHighlights), "en") &&
    hasExpectedCards(arrayValue(contentAr.featureHighlights), "ar");
  if (canUpgrade) {
    upgradeCards(contentEn, "en", mediaId);
    upgradeCards(contentAr, "ar", mediaId);
  }
  config.seedMigrations = { ...migrations, [platformCapabilitiesV2MigrationKey]: true };
  return { changed: true, config, contentAr, contentEn, key: current.key };
}
