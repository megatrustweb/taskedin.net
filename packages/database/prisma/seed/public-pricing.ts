import type {
  PricingComparisonCell,
  PricingComparisonValuesV1,
  PricingPlanDetailsV1
} from "@taskedin/shared-types-validation";

type JsonObject = Record<string, unknown>;

export const publicPricingWidgetKeys = [
  "inner_hero",
  "pricing_plans",
  "comparison_table",
  "how_it_works",
  "faq_accordion",
  "cta_banner"
] as const;

export const publicPricingDefaultWidgetKeys = publicPricingWidgetKeys;

export const publicPricingSeo = {
  metaTitleAr: "باقات وأسعار Taskedin",
  metaTitleEn: "Taskedin Plans and Pricing",
  metaDescriptionAr:
    "قارن بين باقات Taskedin للمهمات والمشاريع والاجتماعات والأتمتة والتقارير واختر الأنسب لفريقك.",
  metaDescriptionEn:
    "Compare Taskedin plans for tasks, projects, meetings, automation, and reporting to find the right fit for your team."
};

type PublicPricingWidgetKey = (typeof publicPricingWidgetKeys)[number];

type PricingPresentationDefaults = {
  version: 1;
  layout: "stack" | "split" | "grid" | "columns";
  alignment: "start" | "center";
  background: "none" | "soft" | "brand" | "gradientGlow";
  mediaPosition: "none";
  density: "comfortable" | "spacious";
  motion: "none" | "reveal";
  intensity: number;
  windowBehavior?: JsonObject;
  languageVisibility: { ar: true; en: true };
};

const presentationDefaults: Record<string, PricingPresentationDefaults> = {
  "inner_hero:pricingHero": {
    version: 1,
    layout: "stack",
    alignment: "center",
    background: "gradientGlow",
    mediaPosition: "none",
    density: "spacious",
    motion: "reveal",
    intensity: 40,
    languageVisibility: { ar: true, en: true }
  },
  "pricing_plans:pricingPlans": {
    version: 1,
    layout: "columns",
    alignment: "center",
    background: "none",
    mediaPosition: "none",
    density: "spacious",
    motion: "reveal",
    intensity: 25,
    windowBehavior: {
      compact: { layout: "stack", density: "comfortable" },
      medium: { layout: "stack", density: "comfortable" }
    },
    languageVisibility: { ar: true, en: true }
  },
  "comparison_table:pricingComparison": {
    version: 1,
    layout: "stack",
    alignment: "center",
    background: "soft",
    mediaPosition: "none",
    density: "spacious",
    motion: "none",
    intensity: 20,
    languageVisibility: { ar: true, en: true }
  },
  "how_it_works:pricingExplainer": {
    version: 1,
    layout: "grid",
    alignment: "center",
    background: "none",
    mediaPosition: "none",
    density: "spacious",
    motion: "reveal",
    intensity: 25,
    windowBehavior: { compact: { layout: "stack" }, medium: { layout: "stack" } },
    languageVisibility: { ar: true, en: true }
  },
  "faq_accordion:pricingFaq": {
    version: 1,
    layout: "split",
    alignment: "start",
    background: "soft",
    mediaPosition: "none",
    density: "spacious",
    motion: "reveal",
    intensity: 20,
    windowBehavior: { compact: { layout: "stack" }, medium: { layout: "stack" } },
    languageVisibility: { ar: true, en: true }
  },
  "cta_banner:pricingCta": {
    version: 1,
    layout: "split",
    alignment: "start",
    background: "brand",
    mediaPosition: "none",
    density: "spacious",
    motion: "reveal",
    intensity: 35,
    windowBehavior: { compact: { layout: "stack" }, medium: { layout: "stack" } },
    languageVisibility: { ar: true, en: true }
  }
};

export interface PublicPricingWidgetSeed {
  key: PublicPricingWidgetKey;
  ordering: number;
  contentAr: JsonObject;
  contentEn: JsonObject;
  config: JsonObject;
  status: "ACTIVE";
}

function pricingWidget(
  key: PublicPricingWidgetKey,
  preset: string,
  ordering: number,
  contentEn: JsonObject,
  contentAr: JsonObject,
  config: JsonObject = {}
): PublicPricingWidgetSeed {
  const presentation = presentationDefaults[`${key}:${preset}`];
  if (!presentation) throw new Error(`Missing Pricing presentation defaults for ${key}:${preset}.`);
  return {
    key,
    ordering,
    contentAr,
    contentEn,
    config: {
      ...config,
      presentation: { widgetKey: key, preset, ...presentation }
    },
    status: "ACTIVE"
  };
}

export function buildPublicPricingSeed(): PublicPricingWidgetSeed[] {
  return [
    pricingWidget(
      "inner_hero",
      "pricingHero",
      0,
      {
        eyebrow: "TASKEDIN PRICING",
        title: "One platform. Three clear ways to grow.",
        description:
          "Bring tasks, projects, meetings, approvals, time, and reporting together in the plan that fits your team today."
      },
      {
        eyebrow: "باقات TASKEDIN",
        title: "منصة واحدة وثلاث طرق واضحة للنمو",
        description:
          "اجمع المهام والمشاريع والاجتماعات والموافقات والوقت والتقارير في الباقة التي تناسب فريقك اليوم."
      }
    ),
    pricingWidget(
      "pricing_plans",
      "pricingPlans",
      1,
      {
        eyebrow: "CHOOSE YOUR PLAN",
        title: "Plans that grow with your operations",
        description:
          "Compare what’s included, then request a quote tailored to your team size and the modules you need.",
        monthlyLabel: "Monthly",
        yearlyLabel: "Yearly",
        saveLabel: "Save",
        annualBillingLabel: "Billed annually at",
        popularLabel: "Most popular",
        currentPriceLabel: "Current price",
        beforePriceLabel: "Before discount",
        missingPriceLabel: "Contact us",
        monthlyPeriodLabel: "/ month",
        yearlyPeriodLabel: "/ year",
        featuresLabel: "Included features",
        modulesLabel: "Included modules"
      },
      {
        eyebrow: "اختر باقتك",
        title: "باقات تنمو مع عمليات فريقك",
        description: "قارن بين الباقات واطلب عرض سعر يناسب حجم فريقك والوحدات التي تحتاجها.",
        monthlyLabel: "شهريًا",
        yearlyLabel: "سنويًا",
        saveLabel: "وفر",
        annualBillingLabel: "تُدفع سنويًا بقيمة",
        popularLabel: "الأكثر شيوعًا",
        currentPriceLabel: "السعر الحالي",
        beforePriceLabel: "قبل الخصم",
        missingPriceLabel: "تواصل معنا",
        monthlyPeriodLabel: "/ شهر",
        yearlyPeriodLabel: "/ سنة",
        featuresLabel: "المميزات المشمولة",
        modulesLabel: "الوحدات المشمولة"
      },
      { defaultBillingPeriod: "yearly", showBillingToggle: true }
    ),
    pricingWidget(
      "comparison_table",
      "pricingComparison",
      2,
      {
        eyebrow: "COMPARE PLANS",
        title: "Find the right level for your team",
        description: "Compare features and usage limits side by side.",
        featureColumnLabel: "Feature",
        scrollInstruction: "Scroll horizontally to compare all plans.",
        missingValueLabel: "Not available"
      },
      {
        eyebrow: "قارن الباقات",
        title: "اعثر على المستوى المناسب لفريقك",
        description: "قارن المميزات وحدود الاستخدام في كل باقة.",
        featureColumnLabel: "الميزة",
        scrollInstruction: "مرّر أفقيًا لمقارنة جميع الباقات.",
        missingValueLabel: "غير متاح"
      }
    ),
    pricingWidget(
      "how_it_works",
      "pricingExplainer",
      3,
      {
        eyebrow: "HOW IT WORKS",
        title: "A clear path to get started",
        steps: [
          {
            id: "compare",
            title: "Compare plans",
            description: "See which modules and features are included in each plan."
          },
          {
            id: "choose",
            title: "Choose your fit",
            description: "Choose a plan based on your team size and the way you work."
          },
          {
            id: "continue",
            title: "Request a quote",
            description:
              "Share your contact details and the modules you’re interested in. Keep the reference number to follow up."
          }
        ]
      },
      {
        eyebrow: "كيف تبدأ",
        title: "مسار واضح للبدء",
        steps: [
          {
            id: "compare",
            title: "قارن الباقات",
            description: "تعرّف على الوحدات والمميزات المشمولة في كل باقة."
          },
          {
            id: "choose",
            title: "اختر الأنسب",
            description: "اختر الباقة المناسبة لحجم فريقك وطريقة عمله."
          },
          {
            id: "continue",
            title: "اطلب عرض سعر",
            description: "أدخل بيانات التواصل وحدد الوحدات التي تهمك، ثم احتفظ برقم الطلب للمتابعة."
          }
        ]
      }
    ),
    pricingWidget(
      "faq_accordion",
      "pricingFaq",
      4,
      {
        eyebrow: "PRICING FAQ",
        title: "Questions about plans and quotes",
        description: "Clear answers to help your team choose and get started with confidence."
      },
      {
        eyebrow: "أسئلة الأسعار",
        title: "أسئلة حول الباقات وعروض الأسعار",
        description: "إجابات واضحة تساعد فريقك على الاختيار والبدء بثقة."
      },
      { categoryKey: "pricing", initialExpandedIndex: 0 }
    ),
    pricingWidget(
      "cta_banner",
      "pricingCta",
      5,
      {
        eyebrow: "READY WHEN YOU ARE",
        title: "Put your team’s work in motion",
        description:
          "Start your Taskedin journey or talk with our team about the best fit for your operations.",
        primaryCtaLabel: "Start Free Trial",
        secondaryCtaLabel: "Contact Us"
      },
      {
        eyebrow: "ابدأ عندما تكون جاهزًا",
        title: "حرّك عمل فريقك في اتجاه أوضح",
        description: "ابدأ رحلتك مع Taskedin أو تواصل مع فريقنا لاختيار الأنسب لعملياتك.",
        primaryCtaLabel: "ابدأ التجربة المجانية",
        secondaryCtaLabel: "تواصل معنا"
      },
      { primaryCtaExternalLinkKey: "free_trial", secondaryCtaLink: "/contact-us" }
    )
  ];
}

export const pricingPlanSeeds: Array<{
  ctaLabelAr: string;
  ctaLabelEn: string;
  currency: string;
  key: string;
  monthlyPrice: string;
  monthlyPriceBeforeDiscount: string | null;
  moduleKeys: readonly string[];
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  isMostPopular: boolean;
  ordering: number;
  details: PricingPlanDetailsV1;
  yearlyPrice: string;
  yearlyPriceBeforeDiscount: string;
}> = [
  {
    ctaLabelAr: "تجربة مجانية لمدة 30 يومًا",
    ctaLabelEn: "30 Days Free Trial",
    currency: "EGP",
    key: "starter",
    monthlyPrice: "349",
    monthlyPriceBeforeDiscount: null,
    moduleKeys: ["tasks-projects", "meetings-decisions", "reports-insights"],
    nameAr: "البداية",
    nameEn: "Starter",
    descriptionAr: "للفرق الصغيرة التي تنظّم العمل اليومي.",
    descriptionEn: "For small teams organizing daily work.",
    isMostPopular: false,
    ordering: 0,
    details: {
      version: 1,
      features: [
        { ar: "إدارة المهام والمشاريع", en: "Task and project management" },
        { ar: "محاضر الاجتماعات وبنود المتابعة", en: "Meeting minutes and action items" },
        { ar: "الأولويات والتذكيرات الذكية", en: "Priorities and smart reminders" },
        { ar: "لوحات متابعة أساسية", en: "Essential progress dashboards" },
        { ar: "حتى 10 أعضاء في الفريق", en: "Up to 10 team members" }
      ],
      limits: [
        { ar: "5 مساحات عمل", en: "5 workspaces" },
        { ar: "تقارير تشغيلية أساسية", en: "Essential operational reports" }
      ]
    },
    yearlyPrice: "3350",
    yearlyPriceBeforeDiscount: "4188"
  },
  {
    ctaLabelAr: "تجربة مجانية لمدة 30 يومًا",
    ctaLabelEn: "30 Days Free Trial",
    currency: "EGP",
    key: "growth",
    monthlyPrice: "749",
    monthlyPriceBeforeDiscount: null,
    moduleKeys: [
      "tasks-projects",
      "meetings-decisions",
      "time-workload",
      "workflows-approvals",
      "reports-insights",
      "team-performance",
      "integrations"
    ],
    nameAr: "الاحترافية",
    nameEn: "Pro",
    descriptionAr: "للفرق المتنامية التي تؤتمت العمل كل أسبوع.",
    descriptionEn: "For growing teams automating work every week.",
    isMostPopular: true,
    ordering: 1,
    details: {
      version: 1,
      features: [
        { ar: "كل ما في باقة البداية", en: "Everything in Starter" },
        { ar: "مشاريع ومساحات عمل غير محدودة", en: "Unlimited projects and workspaces" },
        { ar: "مسارات عمل وموافقات متقدمة", en: "Advanced workflows and approvals" },
        { ar: "تتبع الوقت وتخطيط أحمال العمل", en: "Time tracking and workload planning" },
        { ar: "تقارير متقدمة ومجدولة", en: "Advanced and scheduled reports" },
        { ar: "حتى 50 عضوًا في الفريق", en: "Up to 50 team members" }
      ],
      limits: [
        { ar: "صلاحيات متقدمة حسب الدور", en: "Advanced role-based permissions" },
        { ar: "تكاملات تشغيلية موسعة", en: "Extended operational integrations" }
      ]
    },
    yearlyPrice: "7190",
    yearlyPriceBeforeDiscount: "8988"
  },
  {
    ctaLabelAr: "تجربة مجانية لمدة 30 يومًا",
    ctaLabelEn: "30 Days Free Trial",
    currency: "EGP",
    key: "enterprise",
    monthlyPrice: "1399",
    monthlyPriceBeforeDiscount: null,
    moduleKeys: [
      "tasks-projects",
      "meetings-decisions",
      "time-workload",
      "workflows-approvals",
      "reports-insights",
      "team-performance",
      "integrations",
      "governance-support"
    ],
    nameAr: "الأعمال",
    nameEn: "Business",
    descriptionAr: "للمنظمات التي تحتاج إلى الحوكمة والتوسع.",
    descriptionEn: "For organizations that need governance and scale.",
    isMostPopular: false,
    ordering: 2,
    details: {
      version: 1,
      features: [
        { ar: "كل ما في باقة الاحترافية", en: "Everything in Pro" },
        { ar: "عدد غير محدود من أعضاء الفريق", en: "Unlimited team members" },
        { ar: "لوحات المحافظ والإدارة التنفيذية", en: "Portfolio and executive dashboards" },
        { ar: "أدوار ومسارات اعتماد مخصصة", en: "Custom roles and approval paths" },
        { ar: "سجل تدقيق وحوكمة تشغيلية", en: "Audit trail and operational governance" },
        { ar: "تهيئة ودعم بأولوية", en: "Priority onboarding and support" }
      ],
      limits: [
        { ar: "وصول متقدم للتكاملات وواجهات الربط", en: "Advanced integrations and API access" },
        { ar: "إعدادات تشغيل مخصصة", en: "Custom operational configuration" }
      ]
    },
    yearlyPrice: "13430",
    yearlyPriceBeforeDiscount: "16788"
  }
];

export const pricingModuleSeeds = [
  {
    key: "tasks-projects",
    legacyNameEn: "Tasks",
    nameEn: "Tasks & Projects",
    nameAr: "المهام والمشاريع",
    tooltipEn: "Plan, assign, prioritize, and track work across projects.",
    tooltipAr: "خطط العمل وأسنده ورتب أولوياته وتابعه عبر المشاريع."
  },
  {
    key: "meetings-decisions",
    nameEn: "Meetings & Decisions",
    nameAr: "الاجتماعات والقرارات",
    tooltipEn: "Capture minutes, decisions, owners, and follow-up actions.",
    tooltipAr: "وثّق المحاضر والقرارات والمسؤوليات وإجراءات المتابعة."
  },
  {
    key: "time-workload",
    nameEn: "Time & Workload",
    nameAr: "الوقت وأحمال العمل",
    tooltipEn: "Track effort and balance team capacity before work is delayed.",
    tooltipAr: "تابع الجهد ووازن قدرة الفريق قبل تأخر العمل."
  },
  {
    key: "workflows-approvals",
    nameEn: "Workflows & Approvals",
    nameAr: "مسارات العمل والموافقات",
    tooltipEn: "Standardize repeatable processes and route approvals clearly.",
    tooltipAr: "وحّد العمليات المتكررة ووجّه الموافقات بوضوح."
  },
  {
    key: "reports-insights",
    legacyNameEn: "Reports",
    nameEn: "Reports & Insights",
    nameAr: "التقارير والرؤى",
    tooltipEn: "Turn live operational data into dashboards and reports.",
    tooltipAr: "حوّل بيانات التشغيل المباشرة إلى لوحات وتقارير."
  },
  {
    key: "team-performance",
    legacyNameEn: "Teams",
    nameEn: "Team Performance",
    nameAr: "أداء الفريق",
    tooltipEn: "Understand ownership, throughput, blockers, and capacity.",
    tooltipAr: "افهم المسؤوليات ومعدلات الإنجاز والعوائق والقدرة الاستيعابية."
  },
  {
    key: "integrations",
    nameEn: "Integrations",
    nameAr: "التكاملات",
    tooltipEn: "Connect Taskedin with the tools that support your operations.",
    tooltipAr: "اربط Taskedin بالأدوات التي تدعم عملياتك."
  },
  {
    key: "governance-support",
    legacyNameEn: "Support",
    nameEn: "Governance & Support",
    nameAr: "الحوكمة والدعم",
    tooltipEn: "Strengthen control with auditability, onboarding, and priority support.",
    tooltipAr: "عزّز التحكم بسجل قابل للمراجعة وتهيئة ودعم ذي أولوية."
  }
] as const;

const included = { kind: "included" } as const;
const unavailable = { kind: "unavailable" } as const;

function localizedCell(ar: string, en: string): PricingComparisonCell {
  return { kind: "text", ar, en };
}

function numberCell(value: number, suffixAr?: string, suffixEn?: string): PricingComparisonCell {
  return { kind: "number", value, suffixAr, suffixEn };
}

type PricingComparisonSeedRowSource = {
  labelAr: string;
  labelEn: string;
  group: readonly [key: string, labelEn: string, labelAr: string, ordering: number];
  cells: Record<string, PricingComparisonCell>;
};

const pricingComparisonSeedRows: PricingComparisonSeedRowSource[] = [
  {
    labelEn: "Tasks and assignments",
    labelAr: "المهام والإسناد",
    group: ["core-work", "Core work", "العمل الأساسي", 0],
    cells: { starter: included, growth: included, enterprise: included }
  },
  {
    labelEn: "Workspaces",
    labelAr: "مساحات العمل",
    group: ["core-work", "Core work", "العمل الأساسي", 0],
    cells: {
      starter: numberCell(5, "مساحات", "workspaces"),
      growth: localizedCell("غير محدودة", "Unlimited"),
      enterprise: localizedCell("غير محدودة", "Unlimited")
    }
  },
  {
    labelEn: "Meeting minutes and follow-up",
    labelAr: "محاضر الاجتماعات والمتابعة",
    group: ["core-work", "Core work", "العمل الأساسي", 0],
    cells: { starter: included, growth: included, enterprise: included }
  },
  {
    labelEn: "Time and workload planning",
    labelAr: "تخطيط الوقت وأحمال العمل",
    group: ["core-work", "Core work", "العمل الأساسي", 0],
    cells: { starter: unavailable, growth: included, enterprise: included }
  },
  {
    labelEn: "Workflow automation and approvals",
    labelAr: "أتمتة مسارات العمل والموافقات",
    group: ["automation-visibility", "Automation & visibility", "الأتمتة والرؤية", 1],
    cells: { starter: unavailable, growth: included, enterprise: included }
  },
  {
    labelEn: "Dashboards",
    labelAr: "لوحات المعلومات",
    group: ["automation-visibility", "Automation & visibility", "الأتمتة والرؤية", 1],
    cells: {
      starter: localizedCell("أساسية", "Essential"),
      growth: localizedCell("متقدمة", "Advanced"),
      enterprise: localizedCell("تنفيذية ومحافظ", "Executive & portfolio")
    }
  },
  {
    labelEn: "Scheduled reports",
    labelAr: "التقارير المجدولة",
    group: ["automation-visibility", "Automation & visibility", "الأتمتة والرؤية", 1],
    cells: { starter: unavailable, growth: included, enterprise: included }
  },
  {
    labelEn: "Integrations",
    labelAr: "التكاملات",
    group: ["automation-visibility", "Automation & visibility", "الأتمتة والرؤية", 1],
    cells: {
      starter: localizedCell("أساسية", "Standard"),
      growth: localizedCell("موسعة", "Extended"),
      enterprise: localizedCell("متقدمة وواجهة ربط", "Advanced + API")
    }
  },
  {
    labelEn: "Team members",
    labelAr: "أعضاء الفريق",
    group: ["control-support", "Control & support", "التحكم والدعم", 2],
    cells: {
      starter: numberCell(10, "أعضاء", "members"),
      growth: numberCell(50, "عضوًا", "members"),
      enterprise: localizedCell("غير محدود", "Unlimited")
    }
  },
  {
    labelEn: "Roles and permissions",
    labelAr: "الأدوار والصلاحيات",
    group: ["control-support", "Control & support", "التحكم والدعم", 2],
    cells: {
      starter: localizedCell("أساسية", "Basic"),
      growth: localizedCell("متقدمة", "Advanced"),
      enterprise: localizedCell("مخصصة", "Custom")
    }
  },
  {
    labelEn: "Audit trail",
    labelAr: "سجل التدقيق",
    group: ["control-support", "Control & support", "التحكم والدعم", 2],
    cells: { starter: unavailable, growth: unavailable, enterprise: included }
  },
  {
    labelEn: "Support",
    labelAr: "الدعم",
    group: ["control-support", "Control & support", "التحكم والدعم", 2],
    cells: {
      starter: localizedCell("دعم عبر البريد", "Email support"),
      growth: localizedCell("دعم بأولوية", "Priority support"),
      enterprise: localizedCell("تهيئة ودعم بأولوية", "Priority onboarding & support")
    }
  }
];

export const pricingComparisonSeeds: Array<{
  labelAr: string;
  labelEn: string;
  ordering: number;
  values: PricingComparisonValuesV1;
}> = pricingComparisonSeedRows.map(({ labelEn, labelAr, group, cells }, ordering) => ({
  labelAr,
  labelEn,
  ordering,
  values: {
    version: 1,
    group: { key: group[0], labelEn: group[1], labelAr: group[2], ordering: group[3] },
    cells
  }
}));

export const pricingFaqSeeds = [
  {
    questionEn: "Which plan should my team choose?",
    questionAr: "أي باقة ينبغي أن يختارها فريقي؟",
    answerEn:
      "Start with the features your team uses every day. Compare each plan’s modules and limits, then include any specific requirements in your request.",
    answerAr:
      "ابدأ بالمميزات التي يستخدمها فريقك يوميًا. قارن الوحدات وحدود الاستخدام في كل باقة، وأضف أي متطلبات خاصة في طلبك."
  },
  {
    questionEn: "Can I ask for monthly and yearly options?",
    questionAr: "هل يمكنني طلب مقارنة بين التكلفة الشهرية والسنوية؟",
    answerEn:
      "Yes. Mention the billing periods you want to compare in the message field when requesting a quote.",
    answerAr: "نعم، اذكر في خانة الرسالة فترات الفوترة التي تود المقارنة بينها عند طلب عرض السعر."
  },
  {
    questionEn: "Can we change plans as our team grows?",
    questionAr: "هل يمكننا تغيير الباقة مع نمو الفريق؟",
    answerEn:
      "Yes. Compare the included modules and limits, then choose the plan that matches your current team size and operating needs.",
    answerAr:
      "نعم. قارن الوحدات والحدود المشمولة ثم اختر الباقة التي تناسب حجم فريقك واحتياجات التشغيل الحالية."
  },
  {
    questionEn: "Which Taskedin modules are included?",
    questionAr: "ما وحدات Taskedin المشمولة؟",
    answerEn:
      "Plan cards show the included modules for tasks and projects, meetings and decisions, time and workload, workflows and approvals, reports, team performance, integrations, and governance.",
    answerAr:
      "تعرض بطاقات الباقات الوحدات المشمولة للمهام والمشاريع والاجتماعات والقرارات والوقت وأحمال العمل ومسارات العمل والموافقات والتقارير وأداء الفريق والتكاملات والحوكمة."
  },
  {
    questionEn: "Does requesting a quote start a subscription?",
    questionAr: "هل يبدأ الاشتراك بمجرد طلب عرض السعر؟",
    answerEn:
      "No. The form sends your requirements to the team. It does not start a subscription or charge you.",
    answerAr: "لا، يرسل النموذج احتياجاتك إلى الفريق دون بدء اشتراك أو تحصيل أي مبلغ."
  }
] as const;

export const legacyPricingFaqSeeds = [
  {
    questionEn: "Which plan should my team choose?",
    questionAr: "أي باقة ينبغي أن يختارها فريقي؟",
    answerEn:
      "Compare the managed capabilities and contact the Taskedin team if you need help choosing.",
    answerAr: "قارن الإمكانات المُدارة وتواصل مع فريق Taskedin إذا احتجت إلى المساعدة في الاختيار."
  },
  {
    questionEn: "Are the displayed prices final?",
    questionAr: "هل الأسعار المعروضة نهائية؟",
    answerEn:
      "Final prices and commercial terms must be approved and published by the content owner.",
    answerAr: "يجب أن يعتمد مسؤول المحتوى الأسعار والشروط التجارية النهائية وينشرها."
  },
  {
    questionEn: "Can I compare monthly and yearly billing?",
    questionAr: "هل يمكنني مقارنة الفوترة الشهرية والسنوية؟",
    answerEn:
      "Yes. When approved values are available, the billing selector shows each managed amount independently.",
    answerAr: "نعم. عند توفر القيم المعتمدة، يعرض محدد الفوترة كل مبلغ مُدار بصورة مستقلة."
  },
  {
    questionEn: "Where does the subscription action go?",
    questionAr: "إلى أين ينقلني إجراء الاشتراك؟",
    answerEn:
      "The public website uses a CMS-managed external destination and does not process payments or public accounts.",
    answerAr:
      "يستخدم الموقع العام وجهة خارجية مُدارة عبر نظام المحتوى ولا يعالج المدفوعات أو حسابات المستخدمين."
  }
] as const;

export function isLegacyPricingComposition(
  widgets: ReadonlyArray<{ key: string; config?: unknown }>
): boolean {
  if (widgets.length !== 3) return false;
  return (
    widgets.map((widget) => widget.key).join("|") === "inner_hero|pricing_plans|comparison_table"
  );
}
