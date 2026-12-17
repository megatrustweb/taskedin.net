type JsonObject = Record<string, unknown>;

export const showcaseSliderMigrationKey = "showcaseSliderV2";
export const showcaseAutoplayMigrationKey = "showcaseAutoplayV3";
export const showcaseContentMigrationKey = "showcaseContentV4";

export const taskedinShowcaseCapabilities = [
  {
    descriptionAr:
      "يساعدك الذكاء الاصطناعي على إعداد الخطط وتلخيص العمل وإبراز الخطوات التالية ضمن سياق فريقك.",
    descriptionEn:
      "Draft plans, summarize work, and surface next actions with contextual AI assistance.",
    id: "showcase-ai-assistance",
    titleAr: "مساعد العمل بالذكاء الاصطناعي",
    titleEn: "AI Work Assistance"
  },
  {
    descriptionAr: "أتمت عمليات التسليم والتذكيرات والخطوات المتكررة بقواعد واضحة ومسؤوليات محددة.",
    descriptionEn:
      "Automate handoffs, reminders, and recurring steps with clear rules and ownership.",
    id: "showcase-workflow-automation",
    titleAr: "أتمتة سير العمل",
    titleEn: "Workflow Automation"
  },
  {
    descriptionAr: "خطط العمل وأسنده وتابعه مع مسؤولين ومواعيد وأولويات وحالات واضحة.",
    descriptionEn:
      "Plan, assign, and track work with owners, deadlines, priorities, and clear status.",
    id: "showcase-task-management",
    titleAr: "إدارة المهام",
    titleEn: "Task Management"
  },
  {
    descriptionAr: "وثّق ملاحظات الاجتماعات وقراراتها ومهام المتابعة في سجل واحد قابل للمساءلة.",
    descriptionEn:
      "Capture meeting notes, decisions, and follow-up tasks in one accountable record.",
    id: "showcase-meeting-decisions",
    titleAr: "محاضر الاجتماعات والقرارات",
    titleEn: "Meeting Minutes & Decisions"
  },
  {
    descriptionAr: "راقب أحمال الفريق والتقدم والمواعيد والمخاطر عبر لوحات لحظية تناسب كل دور.",
    descriptionEn:
      "Monitor workload, progress, deadlines, and risks from live role-based dashboards.",
    id: "showcase-smart-dashboards",
    titleAr: "لوحات المعلومات الذكية",
    titleEn: "Smart Dashboards"
  },
  {
    descriptionAr: "حوّل النشاط التشغيلي إلى تقارير واضحة ومجدولة للقيادات وأصحاب المصلحة.",
    descriptionEn:
      "Turn operational activity into clear scheduled reports for leaders and stakeholders.",
    id: "showcase-performance-reports",
    titleAr: "تقارير الأداء",
    titleEn: "Performance Reports"
  },
  {
    descriptionAr: "سجّل الجهد على المهام والمشروعات لتحسين التقديرات وتخطيط طاقة الفريق.",
    descriptionEn:
      "Record effort against tasks and projects to improve estimates and capacity planning.",
    id: "showcase-time-tracking",
    titleAr: "تتبع الوقت",
    titleEn: "Time Tracking"
  },
  {
    descriptionAr: "وجّه الطلبات إلى المراجع المناسب مع السياق والحالة وسجل واضح للقرارات.",
    descriptionEn:
      "Route requests to the right reviewer with context, status, and auditable decisions.",
    id: "showcase-approvals",
    titleAr: "الموافقات",
    titleEn: "Approvals"
  }
] as const;

const showcaseControlLabels = {
  ar: {
    autoplayStartLabel: "استئناف حركة عرض المميزات",
    autoplayStopLabel: "إيقاف حركة عرض المميزات مؤقتًا",
    carouselLabel: "مميزات Taskedin",
    nextLabel: "الميزة التالية",
    previousLabel: "الميزة السابقة",
    slideLabel: "ميزة"
  },
  en: {
    autoplayStartLabel: "Resume showcase animation",
    autoplayStopLabel: "Pause showcase animation",
    carouselLabel: "Taskedin capabilities",
    nextLabel: "Next capability",
    previousLabel: "Previous capability",
    slideLabel: "Capability"
  }
} as const;

const legacyShowcaseTitles = {
  ar: [
    "منتجات مدعومة بالذكاء الاصطناعي",
    "تدفقات العمل",
    "المساعد الذكي",
    "بناء الحلول",
    "الوكلاء الأذكياء",
    "تحليلات الأداء",
    "إدارة علاقات العملاء",
    "إدارة التطوير"
  ],
  en: [
    "AI-powered products",
    "monday workflows",
    "monday sidekick",
    "monday vibe",
    "monday agents",
    "Monday Analytics",
    "Monday Sales CRM",
    "Monday Dev"
  ]
} as const;

const fallbackCardIds = [
  "showcase-ai-products",
  "showcase-workflows",
  "showcase-sidekick",
  "showcase-vibe",
  "showcase-agents",
  "showcase-analytics",
  "showcase-crm",
  "showcase-dev"
] as const;

function objectValue(value: unknown): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function usefulString(value: unknown) {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function cardField(content: JsonObject) {
  return Array.isArray(content.cards_grid)
    ? "cards_grid"
    : Array.isArray(content.cards)
      ? "cards"
      : "cards_grid";
}

function hasLegacyShowcaseFingerprint(content: JsonObject, language: "ar" | "en") {
  const cards = content[cardField(content)];
  if (!Array.isArray(cards) || cards.length !== fallbackCardIds.length) return false;
  return cards.every((candidate, index) => {
    const card = objectValue(candidate);
    return (
      card.id === fallbackCardIds[index] && card.title === legacyShowcaseTitles[language][index]
    );
  });
}

function migrateLegacyShowcaseContent(content: JsonObject, language: "ar" | "en") {
  const field = cardField(content);
  const cards = Array.isArray(content[field]) ? content[field] : [];
  return {
    ...content,
    ...showcaseControlLabels[language],
    [field]: cards.map((candidate, index) => {
      const card = objectValue(candidate);
      const capability = taskedinShowcaseCapabilities[index];
      if (!capability) return card;
      return {
        ...card,
        description: language === "ar" ? capability.descriptionAr : capability.descriptionEn,
        id: capability.id,
        title: language === "ar" ? capability.titleAr : capability.titleEn
      };
    })
  };
}

function migrateCards(content: JsonObject, counterpart: JsonObject, defaultIconMediaId: string) {
  const field = Array.isArray(content.cards_grid)
    ? "cards_grid"
    : Array.isArray(content.cards)
      ? "cards"
      : "cards_grid";
  const cards = Array.isArray(content[field]) ? content[field] : [];
  const counterpartCards = Array.isArray(counterpart[field]) ? counterpart[field] : [];

  return {
    ...content,
    [field]: cards.map((candidate, index) => {
      const card = objectValue(candidate);
      const pairedCard = objectValue(counterpartCards[index]);
      const id =
        usefulString(card.id) ??
        usefulString(pairedCard.id) ??
        fallbackCardIds[index] ??
        `showcase-card-${index + 1}`;
      return {
        ...card,
        id,
        iconMediaId: usefulString(card.iconMediaId) ?? defaultIconMediaId,
        link: usefulString(card.link) ?? "/features"
      };
    })
  };
}

export function migrateShowcaseSliderV2(input: {
  config: JsonObject;
  contentAr: JsonObject;
  contentEn: JsonObject;
  defaultIconMediaId: string;
}) {
  const initialMigrations = objectValue(input.config.seedMigrations);
  let changed = false;
  let config = input.config;
  let contentAr = input.contentAr;
  let contentEn = input.contentEn;

  if (initialMigrations[showcaseSliderMigrationKey] !== true) {
    changed = true;
    config = {
      ...config,
      autoplay: config.autoplay ?? true,
      autoplayIntervalMs: config.autoplayIntervalMs ?? 3500,
      loop: config.loop ?? true,
      primaryCtaLink: usefulString(config.primaryCtaLink) ?? "/features",
      showCounter: config.showCounter ?? true,
      showPagination: config.showPagination ?? false,
      seedMigrations: { ...initialMigrations, [showcaseSliderMigrationKey]: true }
    };
    contentAr = {
      ...migrateCards(input.contentAr, input.contentEn, input.defaultIconMediaId),
      primaryCtaLabel: usefulString(input.contentAr.primaryCtaLabel) ?? "عرض الكل"
    };
    contentEn = {
      ...migrateCards(input.contentEn, input.contentAr, input.defaultIconMediaId),
      primaryCtaLabel: usefulString(input.contentEn.primaryCtaLabel) ?? "See All"
    };
  }

  const migrations = objectValue(config.seedMigrations);
  if (migrations[showcaseAutoplayMigrationKey] !== true) {
    changed = true;
    const currentInterval = config.autoplayIntervalMs;
    config = {
      ...config,
      autoplayIntervalMs:
        currentInterval === undefined || currentInterval === 4500 ? 3500 : currentInterval,
      seedMigrations: { ...migrations, [showcaseAutoplayMigrationKey]: true }
    };
  }

  const contentMigrations = objectValue(config.seedMigrations);
  if (
    contentMigrations[showcaseContentMigrationKey] !== true &&
    hasLegacyShowcaseFingerprint(contentAr, "ar") &&
    hasLegacyShowcaseFingerprint(contentEn, "en")
  ) {
    changed = true;
    config = {
      ...config,
      seedMigrations: { ...contentMigrations, [showcaseContentMigrationKey]: true }
    };
    contentAr = migrateLegacyShowcaseContent(contentAr, "ar");
    contentEn = migrateLegacyShowcaseContent(contentEn, "en");
  }

  return {
    changed,
    config,
    contentAr,
    contentEn,
    defaultIconMediaId: input.defaultIconMediaId
  };
}
