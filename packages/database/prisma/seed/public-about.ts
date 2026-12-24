import {
  aboutBadges,
  aboutBrands,
  aboutCapabilities,
  aboutResults,
  aboutStory,
  heroAccents
} from "./public-about-sections.ts";

type JsonObject = Record<string, unknown>;

export const publicAboutWidgetKeys = [
  "inner_hero",
  "cards_grid",
  "how_it_works",
  "rich_text",
  "benefits",
  "logo_grid",
  "cta_banner"
] as const;

export const publicAboutDefaultWidgetKeys = [
  "inner_hero",
  "cards_grid",
  "how_it_works",
  "rich_text",
  "cards_grid",
  "benefits",
  "cards_grid",
  "cards_grid",
  "logo_grid",
  "cta_banner"
] as const;

export const publicAboutSeo = {
  metaTitleAr: "عن Taskedin | منصة عربية لإدارة العمل",
  metaTitleEn: "About Taskedin | Arabic-First Work Management",
  metaDescriptionAr:
    "تعرّف على Taskedin ورؤيته في ربط المهام والاجتماعات والتقارير ومؤشرات الأداء ضمن نظام تشغيلي واضح.",
  metaDescriptionEn:
    "Learn how Taskedin connects tasks, meetings, reporting, and performance indicators in one clear operating system."
} as const;

type PublicAboutWidgetKey = (typeof publicAboutWidgetKeys)[number];

type AboutPresentationDefaults = {
  alignment: "start" | "center";
  background: "none" | "soft" | "brand" | "gradientGlow";
  density: "comfortable" | "spacious";
  intensity: number;
  layout: "stack" | "split" | "grid" | "carousel";
  mediaPosition: "none" | "end";
  motion: "none" | "reveal" | "float" | "slider";
  windowBehavior?: JsonObject;
};

const aboutPresentationDefaults: Record<string, AboutPresentationDefaults> = {
  "inner_hero:aboutHero": {
    alignment: "start",
    background: "gradientGlow",
    density: "spacious",
    intensity: 45,
    layout: "split",
    mediaPosition: "end",
    motion: "float",
    windowBehavior: {
      compact: {
        alignment: "start",
        density: "comfortable",
        layout: "stack",
        mediaPosition: "end"
      },
      medium: { alignment: "start", density: "comfortable", layout: "stack", mediaPosition: "end" }
    }
  },
  "cards_grid:aboutReasons": {
    alignment: "center",
    background: "none",
    density: "comfortable",
    intensity: 30,
    layout: "grid",
    mediaPosition: "none",
    motion: "reveal"
  },
  "how_it_works:aboutOriginTimeline": {
    alignment: "start",
    background: "brand",
    density: "spacious",
    intensity: 35,
    layout: "split",
    mediaPosition: "none",
    motion: "reveal",
    windowBehavior: {
      compact: { density: "comfortable", layout: "stack" },
      medium: { density: "comfortable", layout: "stack" }
    }
  },
  "rich_text:aboutStory": {
    alignment: "start",
    background: "soft",
    density: "spacious",
    intensity: 30,
    layout: "split",
    mediaPosition: "end",
    motion: "reveal",
    windowBehavior: {
      compact: { density: "comfortable", layout: "stack", mediaPosition: "end" },
      medium: { density: "comfortable", layout: "stack", mediaPosition: "end" }
    }
  },
  "cards_grid:aboutPrinciples": {
    alignment: "center",
    background: "none",
    density: "spacious",
    intensity: 30,
    layout: "grid",
    mediaPosition: "none",
    motion: "reveal"
  },
  "benefits:mediaSplit": {
    alignment: "start",
    background: "soft",
    density: "spacious",
    intensity: 35,
    layout: "split",
    mediaPosition: "end",
    motion: "reveal",
    windowBehavior: {
      compact: { density: "comfortable", layout: "stack", mediaPosition: "end" },
      medium: { density: "comfortable", layout: "stack", mediaPosition: "end" }
    }
  },
  "cards_grid:aboutCapabilities": {
    alignment: "start",
    background: "none",
    density: "spacious",
    intensity: 35,
    layout: "grid",
    mediaPosition: "none",
    motion: "slider"
  },
  "cards_grid:aboutResults": {
    alignment: "center",
    background: "none",
    density: "comfortable",
    intensity: 25,
    layout: "grid",
    mediaPosition: "none",
    motion: "reveal"
  },
  "logo_grid:aboutBrands": {
    alignment: "center",
    background: "soft",
    density: "spacious",
    intensity: 20,
    layout: "carousel",
    mediaPosition: "none",
    motion: "slider"
  },
  "cta_banner:aboutCta": {
    alignment: "start",
    background: "brand",
    density: "comfortable",
    intensity: 25,
    layout: "split",
    mediaPosition: "none",
    motion: "reveal"
  }
};

export interface PublicAboutWidgetSeed {
  key: PublicAboutWidgetKey;
  ordering: number;
  contentAr: JsonObject;
  contentEn: JsonObject;
  config: JsonObject & {
    presentation: { widgetKey: PublicAboutWidgetKey; preset: string } & AboutPresentationDefaults;
  };
  status: "ACTIVE";
}

function aboutWidget(
  key: PublicAboutWidgetKey,
  preset: string,
  ordering: number,
  contentEn: JsonObject,
  contentAr: JsonObject,
  config: JsonObject = {}
): PublicAboutWidgetSeed {
  const presentation = aboutPresentationDefaults[`${key}:${preset}`];
  if (!presentation) throw new Error(`Missing About presentation defaults for ${key}:${preset}.`);
  return {
    key,
    ordering,
    contentAr,
    contentEn,
    config: {
      ...config,
      localPlaceholder: true,
      presentation: { widgetKey: key, preset, ...presentation }
    },
    status: "ACTIVE"
  };
}

export function buildPublicAboutSeed(mediaIds: Record<string, string>): PublicAboutWidgetSeed[] {
  const dashboardMediaId = mediaIds["about-product-dashboard"]?.trim();
  const iconMediaId = mediaIds["about-section-icon"]?.trim();
  if (!dashboardMediaId || !iconMediaId) {
    throw new Error("About seed requires the approved dashboard and brand-mark media roles.");
  }
  const mediaFor = (...roles: string[]) =>
    roles.map((role) => mediaIds[role]?.trim()).find(Boolean) || dashboardMediaId;

  return [
    aboutWidget(
      "inner_hero",
      "aboutHero",
      0,
      {
        accents: heroAccents,
        eyebrow: "About Taskedin",
        title: "A Work Management Platform Built for Real Teams",
        description:
          "Taskedin connects daily tasks, responsibilities, meetings, reports, and performance indicators so teams can turn effort into visible, measurable progress.",
        primaryCtaLabel: "Start Free Trial",
        secondaryCtaLabel: "See How It Works",
        mediaAlt: "Taskedin work management dashboard preview."
      },
      {
        accents: heroAccents,
        eyebrow: "عن Taskedin",
        title: "منصة لإدارة العمل صُممت لفرق العمل الحقيقية",
        description:
          "يربط Taskedin المهام اليومية والمسؤوليات والاجتماعات والتقارير ومؤشرات الأداء حتى تتحول جهود الفريق إلى تقدم واضح وقابل للقياس.",
        primaryCtaLabel: "ابدأ التجربة المجانية",
        secondaryCtaLabel: "اكتشف كيف يعمل",
        mediaAlt: "معاينة للوحة إدارة العمل في Taskedin."
      },
      {
        mediaId: dashboardMediaId,
        primaryCtaExternalLinkKey: "free_trial",
        secondaryCtaLink: "/about-us#origin"
      }
    ),
    aboutWidget(
      "cards_grid",
      "aboutReasons",
      1,
      {
        primaryCtaLabel: "Explore features",
        eyebrow: "WHY TASKEDIN",
        title: "Made for the way Arabic-speaking teams work",
        description:
          "A practical operating system that helps teams start clearly, follow progress, and stay accountable.",
        cards_grid: [
          {
            id: "arabic-first",
            iconKey: "globe",
            title: "Arabic-first",
            description: "Clear Arabic and English workspaces, managed independently."
          },
          {
            id: "start-fast",
            iconKey: "flag",
            title: "Start in minutes",
            description: "Organize work without adding unnecessary process."
          },
          {
            id: "goals-progress",
            iconKey: "target",
            title: "Goals and progress",
            description: "Connect daily responsibilities to the outcomes that matter."
          },
          {
            id: "save-time",
            iconKey: "clock",
            title: "Save follow-up time",
            description: "Keep decisions, updates, and ownership visible in one place."
          },
          {
            id: "meeting-actions",
            iconKey: "clipboard-list",
            title: "Turn decisions into tasks",
            description: "Give each meeting action an owner and a deadline before everyone leaves."
          },
          {
            id: "workload-balance",
            iconKey: "users",
            title: "Balance the workload",
            description:
              "See who has room for the next task and reassign work before deadlines slip."
          }
        ]
      },
      {
        primaryCtaLabel: "استكشف المميزات",
        eyebrow: "لماذا Taskedin",
        title: "مصمم لطريقة عمل الفرق الناطقة بالعربية",
        description: "نظام تشغيلي عملي يساعد الفرق على البدء بوضوح ومتابعة التقدم وتعزيز المساءلة.",
        cards_grid: [
          {
            id: "arabic-first",
            iconKey: "globe",
            title: "عربي أولاً",
            description: "مساحات عمل عربية وإنجليزية واضحة تُدار كل منها بصورة مستقلة."
          },
          {
            id: "start-fast",
            iconKey: "flag",
            title: "ابدأ خلال دقائق",
            description: "نظّم العمل دون إضافة إجراءات غير ضرورية."
          },
          {
            id: "goals-progress",
            iconKey: "target",
            title: "الأهداف والتقدم",
            description: "اربط المسؤوليات اليومية بالنتائج المهمة."
          },
          {
            id: "save-time",
            iconKey: "clock",
            title: "وقت أقل للمتابعة",
            description: "اجمع القرارات والتحديثات والمسؤوليات في مكان واحد واضح."
          },
          {
            id: "meeting-actions",
            iconKey: "clipboard-list",
            title: "من الاجتماع إلى التنفيذ",
            description: "حوّل كل قرار إلى مهمة لها مسؤول وموعد تسليم قبل انتهاء الاجتماع."
          },
          {
            id: "workload-balance",
            iconKey: "users",
            title: "وزّع العمل بتوازن",
            description: "تعرّف على من يمكنه تولّي المهمة التالية وأعد توزيع المهام قبل تأخّرها."
          }
        ]
      },
      { primaryCtaLink: "/features" }
    ),
    aboutWidget(
      "how_it_works",
      "aboutOriginTimeline",
      2,
      {
        eyebrow: "THE TASKEDIN APP JOURNEY",
        title: "How Taskedin connects work from the first task to better decisions",
        description:
          "Follow the Taskedin workflow as tasks, projects, meetings, team performance, and reports become one connected operating rhythm.",
        steps: [
          {
            dateLabel: "18 JAN 2020 · DEMO DATE",
            id: "operational-need",
            label: "01 · ONE OPERATIONAL VIEW",
            title: "Taskedin brings scattered work into one view",
            description:
              "Tasks, owners, deadlines, priorities, and updates meet in one workspace, giving every team a shared place to start.",
            mediaId: mediaFor("home-showcase-card-1")
          },
          {
            dateLabel: "07 SEP 2020 · DEMO DATE",
            id: "arabic-foundation",
            label: "02 · ARABIC-FIRST WORKSPACE",
            title: "Every team works naturally in Arabic or English",
            description:
              "Independently managed RTL and LTR experiences keep navigation, tasks, and updates clear for bilingual organizations.",
            mediaId: mediaFor("about-product-dashboard")
          },
          {
            dateLabel: "24 MAR 2021 · DEMO DATE",
            id: "structured-work",
            label: "03 · ACCOUNTABLE TASKS",
            title: "Every task gains an owner, priority, and due date",
            description:
              "Teams capture responsibilities, define dependencies, and follow status so important work does not disappear between conversations.",
            mediaId: mediaFor("home-showcase-card-3", "home-showcase-card-1")
          },
          {
            dateLabel: "12 NOV 2021 · DEMO DATE",
            id: "project-visibility",
            label: "04 · CONNECTED PROJECTS",
            title: "Projects turn individual tasks into coordinated delivery",
            description:
              "Workspaces group tasks, milestones, owners, and dependencies while preserving the daily view each person needs.",
            mediaId: mediaFor("home-solution-slide-operations", "about-product-dashboard")
          },
          {
            dateLabel: "05 JUL 2022 · DEMO DATE",
            id: "meeting-action",
            label: "05 · MEETINGS TO ACTION",
            title: "Meeting decisions become assigned next steps",
            description:
              "Taskedin records outcomes, assigns follow-up, and keeps actions linked to the meeting context that created them.",
            mediaId: mediaFor("home-showcase-card-4")
          },
          {
            dateLabel: "21 FEB 2023 · DEMO DATE",
            id: "accountability",
            label: "06 · TEAM PERFORMANCE",
            title: "Managers see workload, progress, and blockers together",
            description:
              "Live task signals make it easier to understand capacity, delayed work, and the support each team needs.",
            mediaId: mediaFor("home-platform-capabilities", "about-product-dashboard")
          },
          {
            dateLabel: "14 OCT 2023 · DEMO DATE",
            id: "shared-context",
            label: "07 · FILES & UPDATES",
            title: "Files and conversations stay beside the work",
            description:
              "Attachments, notes, and updates travel with their task or project so every handoff keeps the full context.",
            mediaId: mediaFor("home-showcase-card-3", "about-product-dashboard")
          },
          {
            dateLabel: "09 JUN 2024 · DEMO DATE",
            id: "decision-clarity",
            label: "08 · DASHBOARDS & REPORTS",
            title: "Live dashboards turn progress into clearer decisions",
            description:
              "Taskedin brings status, workload, risks, and outcomes into reports leaders can use without rebuilding the picture.",
            mediaId: mediaFor("home-decision-clarity", "about-product-dashboard")
          },
          {
            dateLabel: "26 APR 2025 · DEMO DATE",
            id: "connected-operations",
            label: "09 · CONNECTED OPERATIONS",
            title: "The whole operating rhythm stays connected",
            description:
              "Tasks, projects, meetings, performance, and reporting work as one system that supports consistent execution.",
            mediaId: mediaFor("home-solution-slide-operations", "about-product-dashboard")
          }
        ]
      },
      {
        eyebrow: "رحلة تطبيق Taskedin",
        title: "كيف يربط Taskedin العمل من أول مهمة إلى قرار أفضل",
        description:
          "توضح هذه الرحلة كيف يجمع Taskedin المهام والمشاريع والاجتماعات وأداء الفريق والتقارير في إيقاع تشغيلي واحد مترابط.",
        steps: [
          {
            dateLabel: "18 يناير 2020 · تاريخ تجريبي",
            id: "operational-need",
            label: "01 · رؤية تشغيلية واحدة",
            title: "يجمع Taskedin العمل المتفرق في رؤية واحدة",
            description:
              "تجتمع المهام والمسؤوليات والمواعيد والأولويات والتحديثات في مساحة واحدة تمنح الفريق نقطة بداية مشتركة.",
            mediaId: mediaFor("home-showcase-card-1")
          },
          {
            dateLabel: "07 سبتمبر 2020 · تاريخ تجريبي",
            id: "arabic-foundation",
            label: "02 · مساحة عمل عربية أولاً",
            title: "يعمل كل فريق بطبيعته بالعربية أو الإنجليزية",
            description:
              "تحافظ تجربتا RTL وLTR المُدارتان بصورة مستقلة على وضوح التنقل والمهام والتحديثات للمنظمات ثنائية اللغة.",
            mediaId: mediaFor("about-product-dashboard")
          },
          {
            dateLabel: "24 مارس 2021 · تاريخ تجريبي",
            id: "structured-work",
            label: "03 · مهام بمسؤولية واضحة",
            title: "تحصل كل مهمة على مسؤول وأولوية وموعد",
            description:
              "توثق الفرق المسؤوليات والاعتماديات وتتابع الحالة حتى لا يضيع العمل المهم بين المحادثات.",
            mediaId: mediaFor("home-showcase-card-3", "home-showcase-card-1")
          },
          {
            dateLabel: "12 نوفمبر 2021 · تاريخ تجريبي",
            id: "project-visibility",
            label: "04 · مشاريع مترابطة",
            title: "تحول المشاريع المهام الفردية إلى إنجاز منسق",
            description:
              "تجمع مساحات العمل المهام والمراحل والمسؤولين والاعتماديات مع الحفاظ على الرؤية اليومية التي يحتاجها كل شخص.",
            mediaId: mediaFor("home-solution-slide-operations", "about-product-dashboard")
          },
          {
            dateLabel: "05 يوليو 2022 · تاريخ تجريبي",
            id: "meeting-action",
            label: "05 · من الاجتماعات إلى التنفيذ",
            title: "تتحول قرارات الاجتماعات إلى خطوات مسندة",
            description:
              "يسجل Taskedin النتائج ويسند المتابعة ويحافظ على ارتباط الإجراءات بسياق الاجتماع الذي أنشأها.",
            mediaId: mediaFor("home-showcase-card-4")
          },
          {
            dateLabel: "21 فبراير 2023 · تاريخ تجريبي",
            id: "accountability",
            label: "06 · أداء الفريق",
            title: "يرى المديرون الأحمال والتقدم والمعوقات معًا",
            description:
              "تجعل إشارات المهام الحية فهم القدرة والعمل المتأخر والدعم الذي يحتاجه كل فريق أكثر سهولة.",
            mediaId: mediaFor("home-platform-capabilities", "about-product-dashboard")
          },
          {
            dateLabel: "14 أكتوبر 2023 · تاريخ تجريبي",
            id: "shared-context",
            label: "07 · الملفات والتحديثات",
            title: "تبقى الملفات والمحادثات بجوار العمل",
            description:
              "تنتقل المرفقات والملاحظات والتحديثات مع المهمة أو المشروع ليحافظ كل تسليم على سياقه الكامل.",
            mediaId: mediaFor("home-showcase-card-3", "about-product-dashboard")
          },
          {
            dateLabel: "09 يونيو 2024 · تاريخ تجريبي",
            id: "decision-clarity",
            label: "08 · لوحات وتقارير",
            title: "تحول اللوحات الحية التقدم إلى قرارات أوضح",
            description:
              "يجمع Taskedin الحالة والأحمال والمخاطر والنتائج في تقارير يستخدمها القادة دون إعادة بناء الصورة.",
            mediaId: mediaFor("home-decision-clarity", "about-product-dashboard")
          },
          {
            dateLabel: "26 أبريل 2025 · تاريخ تجريبي",
            id: "connected-operations",
            label: "09 · تشغيل مترابط",
            title: "يبقى الإيقاع التشغيلي كله مترابطًا",
            description:
              "تعمل المهام والمشاريع والاجتماعات والأداء والتقارير كنظام واحد يدعم تنفيذًا ثابتًا وواضحًا.",
            mediaId: mediaFor("home-solution-slide-operations", "about-product-dashboard")
          }
        ]
      }
    ),
    aboutWidget("rich_text", "aboutStory", 3, aboutStory("en"), aboutStory("ar")),
    aboutWidget(
      "cards_grid",
      "aboutPrinciples",
      4,
      {
        primaryCtaLabel: "Compare plans",
        eyebrow: "OUR PRINCIPLES",
        title: "What We Stand For",
        cards_grid: [
          {
            id: "visible-work",
            title: "Make work visible",
            description: "Everyone can understand priorities and progress."
          },
          {
            id: "ownership",
            title: "Clarify ownership",
            description: "Every responsibility has a clear owner and outcome."
          },
          {
            id: "meeting-action",
            title: "Turn meetings into action",
            description: "Decisions stay documented and connected to follow-up."
          },
          {
            id: "reliable-data",
            title: "Use reliable dashboards",
            description: "Managers see useful information without manual chasing."
          },
          {
            id: "bilingual",
            title: "Work Arabic-first",
            description: "Arabic and English content support real bilingual operations."
          },
          {
            id: "scale",
            title: "Scale with clarity",
            description: "Processes remain understandable as teams and responsibilities grow."
          }
        ]
      },
      {
        primaryCtaLabel: "قارن الباقات",
        eyebrow: "مبادئنا",
        title: "ما نؤمن به",
        cards_grid: [
          {
            id: "visible-work",
            title: "اجعل العمل واضحًا",
            description: "يفهم الجميع الأولويات ومستوى التقدم."
          },
          {
            id: "ownership",
            title: "وضّح المسؤولية",
            description: "لكل مسؤولية صاحب ونتيجة واضحان."
          },
          {
            id: "meeting-action",
            title: "حوّل الاجتماعات إلى تنفيذ",
            description: "تبقى القرارات موثقة ومرتبطة بالمتابعة."
          },
          {
            id: "reliable-data",
            title: "اعتمد على لوحات موثوقة",
            description: "يرى المديرون المعلومات المهمة دون متابعة يدوية مستمرة."
          },
          {
            id: "bilingual",
            title: "اعمل بالعربية أولاً",
            description: "يدعم المحتوى العربي والإنجليزي التشغيل ثنائي اللغة."
          },
          {
            id: "scale",
            title: "توسّع بوضوح",
            description: "تبقى العمليات مفهومة مع نمو الفرق والمسؤوليات."
          }
        ]
      },
      { primaryCtaLink: "/pricing" }
    ),
    aboutWidget(
      "benefits",
      "mediaSplit",
      5,
      {
        eyebrow: "PRODUCT CLARITY",
        title: "A clearer roadmap for daily execution",
        description:
          "See responsibilities, progress, workload, meetings, and reports in one connected view built for practical follow-up.",
        benefits: [
          { id: "work-visibility", title: "A shared view of ownership and progress" },
          { id: "meeting-actions", title: "Decisions connected to accountable actions" },
          { id: "reporting-context", title: "Reporting grounded in daily work" }
        ],
        primaryCtaLabel: "Explore Features",
        secondaryCtaLabel: "Contact Us",
        mediaAlt: "Taskedin dashboard displaying work progress and reporting."
      },
      {
        eyebrow: "وضوح المنتج",
        title: "خريطة أوضح للتنفيذ اليومي",
        description:
          "شاهد المسؤوليات والتقدم وأحمال العمل والاجتماعات والتقارير في رؤية مترابطة صُممت للمتابعة العملية.",
        benefits: [
          { id: "work-visibility", title: "رؤية مشتركة للمسؤوليات والتقدم" },
          { id: "meeting-actions", title: "قرارات مرتبطة بإجراءات ومسؤولين واضحين" },
          { id: "reporting-context", title: "تقارير تستند إلى العمل اليومي" }
        ],
        primaryCtaLabel: "استكشف المميزات",
        secondaryCtaLabel: "تواصل معنا",
        mediaAlt: "لوحة Taskedin تعرض تقدم العمل والتقارير."
      },
      { mediaId: dashboardMediaId, primaryCtaLink: "/features", secondaryCtaLink: "/contact-us" }
    ),
    aboutWidget(
      "cards_grid",
      "aboutCapabilities",
      6,
      {
        eyebrow: "A CONNECTED OPERATING SYSTEM",
        description:
          "Move across the work that matters while keeping ownership, context, and progress connected.",
        primaryCtaLabel: "Explore All Features",
        ...aboutCapabilities(
          "en",
          [
            {
              id: "task-management",
              title: "Task Management",
              heading: "Plan work with visible ownership",
              description:
                "Assign priorities, due dates, dependencies, and owners while keeping execution easy to follow.",
              mediaId: mediaFor("home-showcase-card-3"),
              tone: "purple"
            },
            {
              id: "meeting-intelligence",
              title: "Meeting Intelligence",
              heading: "Turn every decision into a next step",
              description:
                "Document outcomes, assign actions, and preserve the meeting context behind the work.",
              mediaId: mediaFor("home-showcase-card-4"),
              tone: "teal"
            },
            {
              id: "performance-reports",
              title: "Performance Reports",
              heading: "See progress without rebuilding the report",
              description:
                "Bring activity, completion, workload, and operational indicators into a shared management view.",
              mediaId: mediaFor("home-showcase-card-6", "home-decision-clarity"),
              tone: "orange"
            },
            {
              id: "accountability-engine",
              title: "Accountability Engine",
              heading: "Keep commitments visible after the handoff",
              description:
                "Connect owners, deadlines, status, and evidence so follow-up stays grounded in the work itself.",
              mediaId: mediaFor("home-showcase-card-8", "home-decision-clarity"),
              tone: "green"
            },
            {
              id: "workflow-coordination",
              title: "Workflow Coordination",
              heading: "Keep repeatable operations moving",
              description:
                "Coordinate requests, approvals, recurring work, and team handoffs with the context kept intact.",
              mediaId: mediaFor("home-solution-slide-operations", "about-product-dashboard"),
              tone: "lavender"
            }
          ],
          mediaFor
        )
      },
      {
        eyebrow: "نظام تشغيل مترابط",
        description: "انتقل بين الأعمال المهمة مع الحفاظ على ترابط المسؤولية والسياق والتقدم.",
        primaryCtaLabel: "استكشف كل المميزات",
        ...aboutCapabilities(
          "ar",
          [
            {
              id: "task-management",
              title: "إدارة المهام",
              heading: "خطط للعمل بمسؤوليات واضحة",
              description:
                "حدّد الأولويات والمواعيد والاعتماديات والمسؤولين مع إبقاء التنفيذ سهل المتابعة.",
              mediaId: mediaFor("home-showcase-card-3"),
              tone: "purple"
            },
            {
              id: "meeting-intelligence",
              title: "ذكاء الاجتماعات",
              heading: "حوّل كل قرار إلى خطوة تالية",
              description: "وثّق النتائج وأسند الإجراءات واحتفظ بسياق الاجتماع خلف العمل.",
              mediaId: mediaFor("home-showcase-card-4"),
              tone: "teal"
            },
            {
              id: "performance-reports",
              title: "تقارير الأداء",
              heading: "شاهد التقدم دون إعادة بناء التقرير",
              description:
                "اجمع النشاط والإنجاز والأحمال والمؤشرات التشغيلية في رؤية إدارية مشتركة.",
              mediaId: mediaFor("home-showcase-card-6", "home-decision-clarity"),
              tone: "orange"
            },
            {
              id: "accountability-engine",
              title: "محرك المساءلة",
              heading: "أبقِ الالتزامات واضحة بعد التسليم",
              description:
                "اربط المسؤولين والمواعيد والحالة والأدلة لتظل المتابعة مستندة إلى العمل نفسه.",
              mediaId: mediaFor("home-showcase-card-8", "home-decision-clarity"),
              tone: "green"
            },
            {
              id: "workflow-coordination",
              title: "تنسيق سير العمل",
              heading: "حافظ على حركة العمليات المتكررة",
              description:
                "نسّق الطلبات والموافقات والأعمال المتكررة وتسليمات الفرق مع بقاء السياق كاملاً.",
              mediaId: mediaFor("home-solution-slide-operations", "about-product-dashboard"),
              tone: "lavender"
            }
          ],
          mediaFor
        )
      },
      { autoplay: true, loop: true, autoplayIntervalMs: 5000, primaryCtaLink: "/features" }
    ),
    aboutWidget("cards_grid", "aboutResults", 7, aboutResults("en"), aboutResults("ar")),
    aboutWidget("logo_grid", "aboutBrands", 8, aboutBrands("en"), aboutBrands("ar"), {
      logoGap: 56,
      showLogoLabels: true
    }),
    aboutWidget(
      "cta_banner",
      "aboutCta",
      9,
      {
        title: "Ready to make daily work clearer?",
        description:
          "Bring tasks, meetings, responsibilities, and reports into one connected operating system.",
        primaryCtaLabel: "Start Free Trial",
        secondaryCtaLabel: "Contact Us",
        badges: aboutBadges("en")
      },
      {
        title: "هل أنت مستعد لجعل العمل اليومي أكثر وضوحًا؟",
        description: "اجمع المهام والاجتماعات والمسؤوليات والتقارير في نظام تشغيلي واحد مترابط.",
        primaryCtaLabel: "ابدأ التجربة المجانية",
        secondaryCtaLabel: "تواصل معنا",
        badges: aboutBadges("ar")
      },
      { primaryCtaExternalLinkKey: "free_trial", secondaryCtaLink: "/contact-us" }
    )
  ];
}
