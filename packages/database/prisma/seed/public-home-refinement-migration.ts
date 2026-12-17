import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";

type JsonPrimitive = boolean | number | string | null;
type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
type JsonObject = { [key: string]: JsonValue };

type MigrationResult = PublicHomeBatch1WidgetState & { changed: boolean };

export const publicHomeRefinementMigrationKey = "publicHomeRefinementV2";
export const publicHomeMobileShowcaseMigrationKey = "publicHomeMobileShowcaseV3";

export const legacyPublicHomeRefinementStorageKeys = [
  "public-design/170afece57720a0779d5dabc9d80aed46e98eae78cd3bf7cf64ed85f6f0c529c.png",
  "public-design/29fb0428c223e5ce4456e0cead70d6b1a26c59be53e04578b1227aa2e2480101.png",
  "public-design/30409c7b76f2ab4c1c8371317b27a1b0e2e604b6e80446ed0502f0f396b5c199.png",
  "public-design/f7b85c5d6007008562f117cd88572ffca671dbf0f316fe9402782df84e8de92b.png",
  "public-design/65d495ef060d827ef1c8fcdb1a87ee0650669924a7b81d464add990b090e7f68.png",
  "public-design/8b30c964611005ae635762380bba665bea772cfaf0cc9f027f9c41e076f13c26.png",
  "public-design/5507fee0ccd0e15ffe9f5133764135189519572b5bfd395014e13e62dd95740b.png"
] as const;

const featureMediaRoles = [
  ["showcase-ai-assistance", "home-showcase-card-1"],
  ["showcase-workflow-automation", "home-showcase-card-2"],
  ["showcase-task-management", "home-showcase-card-3"],
  ["showcase-meeting-decisions", "home-showcase-card-4"],
  ["showcase-smart-dashboards", "home-showcase-card-5"],
  ["showcase-performance-reports", "home-showcase-card-6"],
  ["showcase-time-tracking", "home-showcase-card-7"],
  ["showcase-approvals", "home-showcase-card-8"]
] as const;

type UseCaseSeed = {
  actionLabel: string;
  actionLink: string;
  description: string;
  heading: string;
  id: string;
  mediaRole: string;
  title: string;
  tone: "teal" | "purple" | "orange" | "green" | "pink" | "lavender";
};

export const publicHomeUseCasesV2 = {
  en: [
    {
      actionLabel: "Explore use case →",
      actionLink: "/features/task-execution-tracking",
      description:
        "Keep milestones, owners, dependencies, and blockers visible across every team involved in delivery.",
      heading: "Coordinate Cross-Team Delivery Without Status Chasing",
      id: "use-case-task-management",
      mediaRole: "home-use-case-card-1",
      title: "Project Delivery",
      tone: "purple"
    },
    {
      actionLabel: "Explore use case →",
      actionLink: "/features/meeting-minutes",
      description:
        "Capture decisions, assign every action, and follow deadlines from the same meeting record.",
      heading: "Turn Decisions Into Owned Next Steps",
      id: "use-case-meeting-minutes",
      mediaRole: "home-use-case-card-2",
      title: "Meeting Follow-Up",
      tone: "pink"
    },
    {
      actionLabel: "Explore use case →",
      actionLink: "/features/smart-dashboards",
      description:
        "Bring completion, workload, deadlines, and emerging risks into a clear leadership view.",
      heading: "See Progress, Risk, and Results in One View",
      id: "use-case-dashboards-reports",
      mediaRole: "home-use-case-card-5",
      title: "Executive Reporting",
      tone: "teal"
    },
    {
      actionLabel: "Explore use case →",
      actionLink: "/features/time-tracking",
      description:
        "Compare planned effort with logged time and spot capacity pressure before work is delayed.",
      heading: "Balance Capacity and Track Effort Transparently",
      id: "use-case-time-tracking",
      mediaRole: "home-use-case-card-4",
      title: "Workload & Time",
      tone: "orange"
    },
    {
      actionLabel: "Explore use case →",
      actionLink: "/features/knowledge-base",
      description:
        "Combine playbooks, checklists, approvals, and handoffs so repeatable work stays consistent.",
      heading: "Standardize Repeatable Work With Playbooks",
      id: "use-case-knowledge-base",
      mediaRole: "home-use-case-card-3",
      title: "Recurring Operations",
      tone: "green"
    },
    {
      actionLabel: "Explore use case →",
      actionLink: "/features/approvals",
      description:
        "Send complete requests to the right reviewers and retain a clear history of every decision.",
      heading: "Route Requests and Keep Every Decision Auditable",
      id: "use-case-approvals",
      mediaRole: "home-use-case-card-6",
      title: "Requests & Approvals",
      tone: "lavender"
    }
  ],
  ar: [
    {
      actionLabel: "استكشف الحالة ←",
      actionLink: "/features/task-execution-tracking",
      description:
        "اجمع المراحل والمسؤوليات والاعتماديات والعوائق في رؤية واضحة لكل الفرق المشاركة في التسليم.",
      heading: "نسّق تسليم المشاريع بين الفرق دون مطاردة تحديثات الحالة",
      id: "use-case-task-management",
      mediaRole: "home-use-case-card-1",
      title: "تسليم المشاريع",
      tone: "purple"
    },
    {
      actionLabel: "استكشف الحالة ←",
      actionLink: "/features/meeting-minutes",
      description: "سجّل القرارات وأسند كل إجراء وتابع مواعيده من سجل الاجتماع نفسه.",
      heading: "حوّل القرارات إلى خطوات تالية واضحة المسؤولية",
      id: "use-case-meeting-minutes",
      mediaRole: "home-use-case-card-2",
      title: "متابعة الاجتماعات",
      tone: "pink"
    },
    {
      actionLabel: "استكشف الحالة ←",
      actionLink: "/features/smart-dashboards",
      description: "اجمع الإنجاز وأحمال العمل والمواعيد والمخاطر الناشئة في رؤية قيادية واضحة.",
      heading: "راقب التقدم والمخاطر والنتائج من شاشة واحدة",
      id: "use-case-dashboards-reports",
      mediaRole: "home-use-case-card-5",
      title: "التقارير التنفيذية",
      tone: "teal"
    },
    {
      actionLabel: "استكشف الحالة ←",
      actionLink: "/features/time-tracking",
      description: "قارن الجهد المخطط بالوقت المسجل واكتشف ضغط القدرة الاستيعابية قبل تأخر العمل.",
      heading: "وازن القدرة الاستيعابية وتابع الجهد بشفافية",
      id: "use-case-time-tracking",
      mediaRole: "home-use-case-card-4",
      title: "الأحمال والوقت",
      tone: "orange"
    },
    {
      actionLabel: "استكشف الحالة ←",
      actionLink: "/features/knowledge-base",
      description: "اجمع أدلة العمل والقوائم والموافقات والتسليمات ليبقى العمل المتكرر متسقًا.",
      heading: "وحّد العمل المتكرر بأدلة وإجراءات واضحة",
      id: "use-case-knowledge-base",
      mediaRole: "home-use-case-card-3",
      title: "العمليات المتكررة",
      tone: "green"
    },
    {
      actionLabel: "استكشف الحالة ←",
      actionLink: "/features/approvals",
      description: "أرسل الطلب كامل السياق إلى المراجعين المناسبين واحتفظ بسجل واضح لكل قرار.",
      heading: "وجّه الطلبات واحتفظ بسجل قابل للمراجعة لكل قرار",
      id: "use-case-approvals",
      mediaRole: "home-use-case-card-6",
      title: "الطلبات والموافقات",
      tone: "lavender"
    }
  ]
} as const satisfies Record<"ar" | "en", readonly UseCaseSeed[]>;

const legacyUseCases = {
  en: new Map([
    [
      "use-case-task-management",
      {
        actionLabel: "Get started →",
        description: "Every task has an owner, deadline and status - visible to the whole team.",
        heading: "Assign, Track and Execute with Clarity",
        title: "Task Management",
        tone: "teal"
      }
    ],
    [
      "use-case-meeting-minutes",
      {
        actionLabel: "Get started →",
        description: "Every meeting creates a record. Action items become tasks automatically.",
        heading: "Document Decisions, Auto-Assign Follow-ups",
        title: "Meeting Minutes",
        tone: "pink"
      }
    ],
    [
      "use-case-dashboards-reports",
      {
        actionLabel: "Get started →",
        description: "Instant dashboards show performance, completion rates and pending items.",
        heading: "Real-Time Visibility for Every Manager",
        title: "Dashboards & Reports",
        tone: "orange"
      }
    ],
    [
      "use-case-time-tracking",
      {
        actionLabel: "Get started →",
        description: "Log time against tasks and projects. Estimates update automatically.",
        heading: "Track Hours, Estimate Work, and Stay on Budget",
        title: "Time Tracking",
        tone: "lavender"
      }
    ],
    [
      "use-case-knowledge-base",
      {
        actionLabel: "Get started →",
        description: "Keep policies, processes, and onboarding guides in one searchable place.",
        heading: "Centralize Docs, SOPs, and Team Playbooks",
        title: "Knowledge Base",
        tone: "teal"
      }
    ],
    [
      "use-case-approvals",
      {
        actionLabel: "Get started →",
        description:
          "Send requests with context. Approvals route automatically to the right people.",
        heading: "Request Sign-off in Seconds, Not Days",
        title: "Approvals",
        tone: "pink"
      }
    ]
  ]),
  ar: new Map([
    [
      "use-case-task-management",
      {
        actionLabel: "ابدأ الآن ←",
        description: "لكل مهمة مسؤول وموعد وحالة واضحة للفريق.",
        heading: "أسند وتابع ونفّذ بوضوح",
        title: "إدارة المهام",
        tone: "teal"
      }
    ],
    [
      "use-case-meeting-minutes",
      {
        actionLabel: "ابدأ الآن ←",
        description: "ينشئ كل اجتماع سجلًا وتتحول بنوده إلى مهام.",
        heading: "وثّق القرارات وأسند المتابعات",
        title: "محاضر الاجتماعات",
        tone: "pink"
      }
    ],
    [
      "use-case-dashboards-reports",
      {
        actionLabel: "ابدأ الآن ←",
        description: "تعرض اللوحات الأداء ونسب الإنجاز والعناصر المعلقة.",
        heading: "رؤية لحظية لكل مدير",
        title: "اللوحات والتقارير",
        tone: "orange"
      }
    ],
    [
      "use-case-time-tracking",
      {
        actionLabel: "ابدأ الآن ←",
        description: "سجّل الوقت على المهام والمشروعات وحدّث التقديرات.",
        heading: "تابع الساعات والتقديرات والميزانية",
        title: "تتبع الوقت",
        tone: "lavender"
      }
    ],
    [
      "use-case-knowledge-base",
      {
        actionLabel: "ابدأ الآن ←",
        description: "احتفظ بالسياسات والعمليات وأدلة التهيئة في مكان واحد.",
        heading: "اجمع الوثائق وإجراءات العمل",
        title: "قاعدة المعرفة",
        tone: "teal"
      }
    ],
    [
      "use-case-approvals",
      {
        actionLabel: "ابدأ الآن ←",
        description: "أرسل الطلب بسياقه ووجّهه تلقائيًا إلى الشخص المناسب.",
        heading: "اطلب الاعتماد خلال ثوانٍ",
        title: "الموافقات",
        tone: "pink"
      }
    ]
  ])
} as const;

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}

function stringValue(value: JsonValue | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

function presentationPreset(config: JsonObject) {
  return stringValue(objectValue(config.presentation).preset);
}

function migrateFeatureContent(
  content: JsonObject,
  mediaIds: Readonly<Record<string, string>>,
  legacyMediaIds: ReadonlySet<string>
) {
  const field = Array.isArray(content.cards_grid)
    ? "cards_grid"
    : Array.isArray(content.cards)
      ? "cards"
      : null;
  if (!field) return content;
  const roles = new Map<string, string>(featureMediaRoles);
  return {
    ...content,
    [field]: (content[field] as JsonValue[]).map((candidate) => {
      const card = objectValue(candidate);
      const role = roles.get(stringValue(card.id));
      const nextMediaId = role ? mediaIds[role]?.trim() : "";
      const currentMediaId = stringValue(card.imageMediaId);
      if (!nextMediaId || !currentMediaId || !legacyMediaIds.has(currentMediaId)) return card;
      return { ...card, imageMediaId: nextMediaId };
    })
  };
}

function hasOwn(object: JsonObject, field: string) {
  return Object.prototype.hasOwnProperty.call(object, field);
}

function migrateUseCaseContent(
  content: JsonObject,
  language: "ar" | "en",
  mediaIds: Readonly<Record<string, string>>,
  legacyMediaIds: ReadonlySet<string>
) {
  if (!Array.isArray(content.featureHighlights)) return content;
  const desired = new Map<string, UseCaseSeed>(
    publicHomeUseCasesV2[language].map((item) => [item.id, item])
  );
  const legacy = legacyUseCases[language] as ReadonlyMap<
    string,
    Pick<UseCaseSeed, "actionLabel" | "description" | "heading" | "title" | "tone">
  >;
  return {
    ...content,
    featureHighlights: content.featureHighlights.map((candidate) => {
      const card = objectValue(candidate);
      const id = stringValue(card.id);
      const next = desired.get(id);
      const previous = legacy.get(id);
      if (!next || !previous) return card;
      const currentMediaId = stringValue(card.mediaId);
      const nextMediaId = mediaIds[next.mediaRole]?.trim();
      const migrated = { ...card };
      for (const field of ["actionLabel", "description", "heading", "title", "tone"] as const) {
        if (stringValue(card[field]) === previous[field] && stringValue(card[field])) {
          migrated[field] = next[field];
        }
      }
      if (nextMediaId && currentMediaId && legacyMediaIds.has(currentMediaId)) {
        migrated.mediaId = nextMediaId;
      }
      return migrated;
    })
  };
}

export function migratePublicHomeRefinementV2(
  current: PublicHomeBatch1WidgetState,
  mediaIds: Readonly<Record<string, string>>,
  legacyMediaIds: ReadonlySet<string>
): MigrationResult {
  const config = structuredClone(current.config);
  let contentAr = structuredClone(current.contentAr);
  let contentEn = structuredClone(current.contentEn);
  const migrations = objectValue(config.seedMigrations);
  const preset = presentationPreset(config);
  const featureTarget =
    current.key === "cards_grid" && (preset === "showcaseSlider" || preset === "featuresWheelV2");
  const useCasesTarget = current.key === "feature_listing" && preset === "useCasesSlider";
  const integrationsTarget = current.key === "logo_grid" && preset === "integrationsOrbit";
  const visibilityTarget = current.key === "benefits" && preset === "mediaSplit";
  const mobileShowcaseTarget = current.key === "app_store_links" && preset === "mobileShowcase";
  const target =
    featureTarget ||
    useCasesTarget ||
    integrationsTarget ||
    visibilityTarget ||
    mobileShowcaseTarget;
  const migrationKey = mobileShowcaseTarget
    ? publicHomeMobileShowcaseMigrationKey
    : publicHomeRefinementMigrationKey;

  if (!target || migrations[migrationKey] === true) {
    return { changed: false, config, contentAr, contentEn, key: current.key };
  }

  if (featureTarget) {
    if (featureMediaRoles.some(([, role]) => !mediaIds[role]?.trim())) {
      return { changed: false, config, contentAr, contentEn, key: current.key };
    }
    contentAr = migrateFeatureContent(contentAr, mediaIds, legacyMediaIds);
    contentEn = migrateFeatureContent(contentEn, mediaIds, legacyMediaIds);
  }

  if (useCasesTarget) {
    if (publicHomeUseCasesV2.en.some(({ mediaRole }) => !mediaIds[mediaRole]?.trim())) {
      return { changed: false, config, contentAr, contentEn, key: current.key };
    }
    contentAr = migrateUseCaseContent(contentAr, "ar", mediaIds, legacyMediaIds);
    contentEn = migrateUseCaseContent(contentEn, "en", mediaIds, legacyMediaIds);
  }

  if (integrationsTarget) {
    const presentation = objectValue(config.presentation);
    const background = stringValue(presentation.background);
    config.presentation = {
      ...presentation,
      ...(background === "soft" ? { background: "gradientGlow" } : {})
    };
    if (!hasOwn(config, "primaryCtaExternalLinkKey")) {
      config.primaryCtaExternalLinkKey = "free_trial";
    }
    if (!hasOwn(contentEn, "primaryCtaLabel")) contentEn.primaryCtaLabel = "Start Free Trial";
    if (!hasOwn(contentAr, "primaryCtaLabel")) {
      contentAr.primaryCtaLabel = "ابدأ التجربة المجانية";
    }
  }

  if (visibilityTarget) {
    const presentation = objectValue(config.presentation);
    const background = stringValue(presentation.background);
    config.presentation = {
      ...presentation,
      ...(background === "gradientGlow" ? { background: "soft" } : {})
    };
  }

  if (mobileShowcaseTarget) {
    const nextMediaId = mediaIds["home-mobile-showcase"]?.trim();
    const currentMediaId = stringValue(config.mediaId);
    if (nextMediaId && currentMediaId && legacyMediaIds.has(currentMediaId)) {
      config.mediaId = nextMediaId;
    }
    delete config.qrCodeUrl;
    if (!hasOwn(config, "appStoreExternalLinkKey")) {
      config.appStoreExternalLinkKey = "app_store";
    }
    if (!hasOwn(config, "googlePlayExternalLinkKey")) {
      config.googlePlayExternalLinkKey = "google_play";
    }
    const presentation = objectValue(config.presentation);
    const background = stringValue(presentation.background);
    config.presentation = {
      ...presentation,
      ...(background === "gradientGlow" ? { background: "soft" } : {})
    };
  }

  config.seedMigrations = { ...migrations, [migrationKey]: true };
  return { changed: true, config, contentAr, contentEn, key: current.key };
}
