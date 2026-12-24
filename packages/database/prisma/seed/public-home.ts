import {
  publicHeaderConfigSchema,
  type PublicHeaderConfig
} from "../../../shared-types-validation/src/public-shell.ts";
import {
  publicHomeFeaturesV2TerminalAr,
  publicHomeFeaturesV2TerminalEn,
  publicHomeFeaturesV2TerminalMigrationKey
} from "./public-home-features-v2-terminal-migration.ts";
import { publicHomeFeatureMediaMigrationKey } from "./public-home-feature-media-migration.ts";
import {
  buildPublicHomeTestimonials,
  publicHomeTestimonialsV1MigrationKey
} from "./public-home-testimonials-migration.ts";
import {
  publicHomeMobileShowcaseMigrationKey,
  publicHomeRefinementMigrationKey,
  publicHomeUseCasesV2
} from "./public-home-refinement-migration.ts";
import { publicHomeFaqColumnIds } from "./public-faqs.ts";
import {
  publicHomeDownloadCtaV2MigrationKey,
  publicHomeDownloadCtaV3MigrationKey
} from "./public-home-download-cta-migration.ts";

export const publicHomeMediaRoles = [
  "app-store-badge-apple",
  "app-store-badge-google",
  "brand-logo-mark",
  "brand-primary-logo",
  "home-blog-cover-1",
  "home-blog-cover-2",
  "home-blog-cover-3",
  "home-company-profile-background",
  "home-decision-clarity",
  "home-decision-makers",
  "home-hero-background",
  "home-hero-browser",
  "home-hero-mobile",
  "home-mobile-showcase",
  "home-store-download-devices",
  "home-platform-capabilities",
  "home-solution-slide-marketing",
  "home-solution-slide-sales",
  "home-solution-slide-product",
  "home-solution-slide-operations",
  "home-showcase-card-1",
  "home-showcase-card-2",
  "home-showcase-card-3",
  "home-showcase-card-4",
  "home-showcase-card-5",
  "home-showcase-card-6",
  "home-showcase-card-7",
  "home-showcase-card-8",
  "home-use-cases",
  "home-use-case-card-1",
  "home-use-case-card-2",
  "home-use-case-card-3",
  "home-use-case-card-4",
  "home-use-case-card-5",
  "home-use-case-card-6"
] as const;

type HomeMediaRole = (typeof publicHomeMediaRoles)[number];
type JsonObject = Record<string, unknown>;

type HomePresentationDefaults = {
  alignment: "start" | "center";
  background: "none" | "soft" | "gradientGlow" | "gridDots";
  intensity: number;
  motion: "reveal" | "slider" | "interactive";
};

const homePresentationDefaults: Record<string, HomePresentationDefaults> = {
  "app_store_links:mobileShowcase": {
    alignment: "start",
    background: "soft",
    intensity: 45,
    motion: "reveal"
  },
  "app_store_links:storeDownload": {
    alignment: "center",
    background: "none",
    intensity: 40,
    motion: "reveal"
  },
  "benefits:editorialFeature": {
    alignment: "start",
    background: "soft",
    intensity: 45,
    motion: "reveal"
  },
  "benefits:mediaSplit": {
    alignment: "start",
    background: "soft",
    intensity: 45,
    motion: "reveal"
  },
  "blog_listing:default": {
    alignment: "center",
    background: "none",
    intensity: 35,
    motion: "reveal"
  },
  "cards_grid:showcaseSlider": {
    alignment: "center",
    background: "none",
    intensity: 55,
    motion: "slider"
  },
  "cards_grid:featuresWheelV2": {
    alignment: "center",
    background: "soft",
    intensity: 70,
    motion: "interactive"
  },
  "cards_grid:solutionTabs": {
    alignment: "center",
    background: "soft",
    intensity: 65,
    motion: "interactive"
  },
  "cards_grid:testimonialCarousel": {
    alignment: "center",
    background: "gradientGlow",
    intensity: 50,
    motion: "slider"
  },
  "company_profile_download:default": {
    alignment: "start",
    background: "gridDots",
    intensity: 30,
    motion: "reveal"
  },
  "cta_banner:default": {
    alignment: "start",
    background: "none",
    intensity: 35,
    motion: "reveal"
  },
  "faq_accordion:default": {
    alignment: "start",
    background: "gradientGlow",
    intensity: 40,
    motion: "interactive"
  },
  "feature_listing:capabilityColumns": {
    alignment: "start",
    background: "none",
    intensity: 70,
    motion: "interactive"
  },
  "feature_listing:useCasesSlider": {
    alignment: "center",
    background: "soft",
    intensity: 60,
    motion: "slider"
  },
  "hero:homeHeroV2": {
    alignment: "center",
    background: "none",
    intensity: 100,
    motion: "reveal"
  },
  "logo_grid:default": {
    alignment: "center",
    background: "none",
    intensity: 25,
    motion: "slider"
  },
  "logo_grid:integrationsOrbit": {
    alignment: "start",
    background: "gradientGlow",
    intensity: 45,
    motion: "interactive"
  },
  "pricing_teaser:default": {
    alignment: "center",
    background: "gradientGlow",
    intensity: 35,
    motion: "reveal"
  }
};

export const publicHomeTheme = {
  version: 1,
  mode: "light",
  semanticColors: {
    primary: "#71509c",
    secondary: "#6ebbb9",
    textPrimary: "#25212a",
    textMuted: "#6f6878",
    surface: "#ffffff",
    surfaceDefault: "#f8fafc",
    surfaceSoft: "#f7f5fa"
  },
  gradients: {
    brand: { from: "#71509c", to: "#6ebbb9", angleDegrees: 135 },
    surface: { from: "#ffffff", to: "#f7f5fa", angleDegrees: 180 }
  },
  fontRoles: {
    en: { body: "inter", display: "montserratAlternates" },
    ar: { body: "systemArabic", display: "systemArabic" }
  },
  typeScale: {
    display: { fontSize: 64, lineHeight: 72, fontWeight: 700 },
    headline: { fontSize: 40, lineHeight: 48, fontWeight: 700 },
    title: { fontSize: 24, lineHeight: 32, fontWeight: 600 },
    body: { fontSize: 16, lineHeight: 26, fontWeight: 400 },
    label: { fontSize: 14, lineHeight: 20, fontWeight: 500 }
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 40, section: 80 },
  containers: {
    contentMaxWidth: 1440,
    gutters: { compact: 16, medium: 24, expanded: 32, large: 40, extraLarge: 48 }
  },
  sectionPadding: { compact: 48, medium: 64, expanded: 80, large: 96, extraLarge: 112 },
  radii: { small: 8, control: 12, card: 24, pill: 32 },
  shadows: {
    card: { x: 0, y: 8, blur: 32, spread: 0, color: "#25212a", opacity: 0.1 },
    floating: { x: 0, y: 16, blur: 48, spread: 0, color: "#25212a", opacity: 0.16 }
  },
  responsiveProfile: {
    breakpoints: { medium: 600, expanded: 840, large: 1200, extraLarge: 1600 }
  },
  motion: { profile: "standard", durationMs: 400, amplitude: 12, opacity: 1 },
  backgroundPresets: { page: "none", section: "soft" }
} as const;

export const publicHomeHeaderConfig = {
  version: 1,
  mode: "light",
  bannerText: {
    ar: "حوّل العمل اليومي إلى تقدّم واضح ونتائج قابلة للقياس مع تاسكدإن.",
    en: "Turn daily work into clear, measurable progress with Taskedin."
  },
  actions: [
    {
      id: "header-login",
      label: { ar: "تسجيل", en: "Login" },
      externalLinkKey: "login",
      emphasis: "secondary",
      visibility: { ar: true, en: true }
    },
    {
      id: "header-free-trial",
      label: { ar: "تجربة مجانية", en: "Free Trial" },
      externalLinkKey: "free_trial",
      emphasis: "primary",
      visibility: { ar: true, en: true }
    }
  ],
  mobileMenuLabel: { ar: "القائمة", en: "Menu" }
} as const;

export interface PublicHomeWidgetSeed {
  key:
    | "hero"
    | "cards_grid"
    | "benefits"
    | "feature_listing"
    | "pricing_teaser"
    | "app_store_links"
    | "logo_grid"
    | "blog_listing"
    | "company_profile_download"
    | "faq_accordion"
    | "cta_banner";
  ordering: number;
  contentAr: JsonObject;
  contentEn: JsonObject;
  config: JsonObject & {
    presentation: { widgetKey: string; preset: string } & HomePresentationDefaults;
  };
  status: "ACTIVE";
}

export function upgradePublicHeaderDefaults(input: unknown): PublicHeaderConfig | null {
  const parsed = publicHeaderConfigSchema.safeParse(input);
  if (!parsed.success) return null;

  let actionLabelChanged = false;
  const actions = parsed.data.actions.map((action) => {
    const compactArabicLabel =
      action.id === "header-login" && action.label.ar === "تسجيل الدخول"
        ? "تسجيل"
        : action.id === "header-free-trial" && action.label.ar === "ابدأ التجربة المجانية"
          ? "تجربة مجانية"
          : action.label.ar;
    const compactEnglishLabel =
      action.id === "header-free-trial" && action.label.en === "Start Free Trial"
        ? "Free Trial"
        : action.label.en;

    if (compactArabicLabel === action.label.ar && compactEnglishLabel === action.label.en) {
      return action;
    }
    actionLabelChanged = true;
    return {
      ...action,
      label: { ...action.label, ar: compactArabicLabel, en: compactEnglishLabel }
    };
  });

  const bannerMissing = parsed.data.bannerText === undefined;
  if (!bannerMissing && !actionLabelChanged) return null;

  return {
    ...parsed.data,
    ...(bannerMissing ? { bannerText: { ...publicHomeHeaderConfig.bannerText } } : {}),
    actions
  };
}

export const addDefaultMarketingBanner = upgradePublicHeaderDefaults;

export interface PublicHomeCollectionPageSeed {
  pageKey: string;
  parentSlugEn: "features" | "blogs";
  titleEn: string;
  titleAr: string;
  slugEn: string;
  slugAr: string;
  templateKey: "feature_detail_template" | "blog_post_template";
}

export const publicHomeFeaturePages: readonly PublicHomeCollectionPageSeed[] = [];

export const publicHomeBlogPages = [
  {
    pageKey: "blogs/local-validation-readiness",
    parentSlugEn: "blogs",
    titleEn: "How newsrooms collaborate on breaking stories across timezones",
    titleAr: "كيف تتعاون غرف الأخبار على القصص العاجلة عبر المناطق الزمنية",
    slugEn: "local-validation-readiness",
    slugAr: "local-validation-readiness",
    templateKey: "blog_post_template"
  },
  {
    pageKey: "blogs/cms-content-operations",
    parentSlugEn: "blogs",
    titleEn: "Localized campaigns in real-time: what works (and what doesn't)",
    titleAr: "الحملات المحلية في الوقت الفعلي: ما الذي ينجح وما الذي لا ينجح",
    slugEn: "cms-content-operations",
    slugAr: "cms-content-operations",
    templateKey: "blog_post_template"
  },
  {
    pageKey: "blogs/bilingual-user-journeys",
    parentSlugEn: "blogs",
    titleEn: "Bilingual user journeys: design, document, and ship in one flow",
    titleAr: "رحلات المستخدم ثنائية اللغة: صمّم ووثّق وانشر ضمن تدفق واحد",
    slugEn: "bilingual-user-journeys",
    slugAr: "bilingual-user-journeys",
    templateKey: "blog_post_template"
  }
] as const satisfies readonly PublicHomeCollectionPageSeed[];

export const publicHomeCollectionPages = [
  ...publicHomeFeaturePages,
  ...publicHomeBlogPages
] as const;

export function buildPublicHomeCollectionSeed(mediaIdsInput: Record<string, string>) {
  const mediaIds = requireMediaRoles(mediaIdsInput);
  const excerpts = [
    {
      excerptEn:
        "A look at the workflows, tools, and rituals that keep global reporting teams aligned-without sacrificing speed or accuracy.",
      excerptAr:
        "نظرة على تدفقات العمل والأدوات والممارسات التي تحافظ على تنسيق فرق الأخبار العالمية دون التضحية بالسرعة أو الدقة.",
      coverMediaId: mediaIds["home-blog-cover-1"]
    },
    {
      excerptEn:
        "Learn how global agencies keep messaging consistent while giving regional teams the autonomy they need to move fast.",
      excerptAr:
        "تعرّف على كيفية حفاظ الوكالات العالمية على اتساق الرسائل مع منح الفرق الإقليمية الاستقلالية اللازمة للتحرك بسرعة.",
      coverMediaId: mediaIds["home-blog-cover-2"]
    },
    {
      excerptEn:
        "Product teams are building experiences for global users. Here's how to keep translation and design in sync from day one.",
      excerptAr:
        "تبني فرق المنتجات تجارب لمستخدمين عالميين؛ إليك كيفية إبقاء الترجمة والتصميم متزامنين منذ اليوم الأول.",
      coverMediaId: mediaIds["home-blog-cover-3"]
    }
  ] as const;

  return {
    featurePages: publicHomeFeaturePages,
    blogPosts: publicHomeBlogPages.map((page, index) => ({
      ...page,
      ...excerpts[index]!,
      publishedAtOffsetMs: index === 0 ? 0 : index * -1000
    }))
  };
}

function requireMediaRoles(mediaIds: Record<string, string>): Record<HomeMediaRole, string> {
  for (const role of publicHomeMediaRoles) {
    if (!mediaIds[role]?.trim())
      throw new Error(`Missing selected public design media role: ${role}`);
  }
  return mediaIds as Record<HomeMediaRole, string>;
}

function homeWidget(
  key: PublicHomeWidgetSeed["key"],
  preset: string,
  ordering: number,
  contentEn: JsonObject,
  contentAr: JsonObject,
  config: JsonObject = {}
): PublicHomeWidgetSeed {
  const presentation = homePresentationDefaults[`${key}:${preset}`];
  if (!presentation) throw new Error(`Missing Home presentation defaults for ${key}:${preset}.`);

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

export function buildPublicHomeSeed(mediaIdsInput: Record<string, string>): PublicHomeWidgetSeed[] {
  const mediaIds = requireMediaRoles(mediaIdsInput);
  const heroPhotos = () => [
    { id: "workflow", mediaId: mediaIds["home-use-case-card-3"], fillCircle: true },
    { id: "deadlines", mediaId: mediaIds["home-use-case-card-4"], fillCircle: true },
    { id: "reports", mediaId: mediaIds["home-use-case-card-5"], fillCircle: true }
  ];
  const showcaseMediaIds = [
    mediaIds["home-showcase-card-1"],
    mediaIds["home-showcase-card-2"],
    mediaIds["home-showcase-card-3"],
    mediaIds["home-showcase-card-4"],
    mediaIds["home-showcase-card-5"],
    mediaIds["home-showcase-card-6"],
    mediaIds["home-showcase-card-7"],
    mediaIds["home-showcase-card-8"]
  ];
  const cardsForLanguage = (language: "ar" | "en") =>
    taskedinShowcaseCapabilities.map((card, index) => ({
      id: card.id,
      iconMediaId: mediaIds["brand-logo-mark"],
      title: language === "ar" ? card.titleAr : card.titleEn,
      description: language === "ar" ? card.descriptionAr : card.descriptionEn,
      ...(showcaseMediaIds[index] ? { imageMediaId: showcaseMediaIds[index] } : {}),
      ctaLabel: language === "ar" ? "استكشف الميزة" : "Explore feature",
      link: "/features"
    }));
  const canonicalFeatureLinks: Readonly<Record<string, string>> = {
    "/features/task-execution-tracking": "/features/project-task-management",
    "/features/meeting-minutes": "/features/meetings-decisions",
    "/features/smart-dashboards": "/features/detailed-reports",
    "/features/knowledge-base": "/features/comments-files-updates",
    "/features/approvals": "/features/goals-responsibilities"
  };
  const useCasesForLanguage = (language: "ar" | "en") =>
    publicHomeUseCasesV2[language].map(({ mediaRole, ...useCase }) => ({
      ...useCase,
      actionLink: canonicalFeatureLinks[useCase.actionLink] ?? useCase.actionLink,
      mediaId: mediaIds[mediaRole as HomeMediaRole]
    }));

  const widgets: PublicHomeWidgetSeed[] = [
    homeWidget(
      "hero",
      "homeHeroV2",
      0,
      {
        eyebrow: "New: AI-Powered Automations",
        evidenceText: "Trusted by 3,000+ organizations.",
        evidenceLogos: heroPhotos(),
        benefits: [
          { id: "tasks", label: "Task planning", iconKey: "clipboard-list" },
          { id: "teams", label: "Team collaboration", iconKey: "users" },
          { id: "reports", label: "Progress reports", iconKey: "bar-chart-2" }
        ],
        title:
          "Build [clearer plans / smarter tasks / focused teams / aligned goals] with real-time visibility, accountability, and control.",
        description:
          "Taskedin is a smart Arabic business management platform, accessible through mobile and web",
        visual: {
          alt: "Taskedin dashboard shown in desktop and mobile layouts.",
          browserTitle: "Taskedin Dashboard",
          browserUrl: "Taskedin.net",
          activeItem: "Overview",
          navigation: ["Overview", "Tasks", "Meetings", "Reports", "Settings"],
          mobileTitle: "Taskedin Dashboard",
          chartTitle: "Q2 Report"
        },
        primaryCtaLabel: "Get Started for Free",
        secondaryCtaLabel: "Book a Demo"
      },
      {
        eyebrow: "جديد: أتمتة مدعومة بالذكاء الاصطناعي",
        evidenceText: "موثوق من قبل +3000 جهة وشركة",
        evidenceLogos: heroPhotos(),
        benefits: [
          { id: "tasks", label: "تخطيط المهام", iconKey: "clipboard-list" },
          { id: "teams", label: "تعاون الفريق", iconKey: "users" },
          { id: "reports", label: "تقارير التقدم", iconKey: "bar-chart-2" }
        ],
        title:
          "نظّم عمل فريقك [بلوحات معلومات واضحة. / ومتابعة يومية. / ومساءلة للفريق. / وقرارات أذكى.]",
        description:
          "Taskedin منصة عربية ذكية لإدارة الأعمال، متاحة عبر الجوال والويب ضمن هذه البيانات المحلية التجريبية.",
        visual: {
          alt: "لوحة Taskedin معروضة بتخطيطي سطح المكتب والجوال.",
          browserTitle: "لوحة Taskedin",
          browserUrl: "Taskedin.net",
          activeItem: "نظرة عامة",
          navigation: ["نظرة عامة", "المهام", "الاجتماعات", "التقارير", "الإعدادات"],
          mobileTitle: "لوحة Taskedin",
          chartTitle: "تقرير الربع الثاني"
        },
        primaryCtaLabel: "ابدأ مجانًا",
        secondaryCtaLabel: "احجز عرضًا توضيحيًا"
      },
      {
        desktopMediaId: mediaIds["home-hero-browser"],
        showBenefits: true,
        showTrustpilot: true,
        heroGroupOrder: ["benefits", "trustpilot", "evidence"],
        showEvidence: true,
        evidenceStars: 5,
        mobileMediaId: mediaIds["home-hero-mobile"],
        primaryCtaExternalLinkKey: "free_trial",
        secondaryCtaLink: "/contact-us"
      }
    ),
    homeWidget(
      "cards_grid",
      "showcaseSlider",
      1,
      {
        autoplayStartLabel: "Resume showcase animation",
        autoplayStopLabel: "Pause showcase animation",
        carouselLabel: "Taskedin capabilities",
        eyebrow: "OUR FEATURES",
        nextLabel: "Next capability",
        previousLabel: "Previous capability",
        slideLabel: "Capability",
        title:
          "An integrated system that brings your <highlight>operational processes</highlight> together on a single platform",
        primaryCtaLabel: "See All",
        cards_grid: cardsForLanguage("en")
      },
      {
        autoplayStartLabel: "استئناف حركة عرض المميزات",
        autoplayStopLabel: "إيقاف حركة عرض المميزات مؤقتًا",
        carouselLabel: "مميزات Taskedin",
        eyebrow: "مميزاتنا",
        nextLabel: "الميزة التالية",
        previousLabel: "الميزة السابقة",
        slideLabel: "ميزة",
        title: "نظام متكامل يجمع <highlight>عملياتك التشغيلية</highlight> في منصة واحدة",
        primaryCtaLabel: "عرض الكل",
        cards_grid: cardsForLanguage("ar")
      },
      {
        autoplay: true,
        autoplayIntervalMs: 3500,
        loop: true,
        primaryCtaLink: "/features",
        seedMigrations: {
          [publicHomeFeatureMediaMigrationKey]: true,
          [publicHomeRefinementMigrationKey]: true,
          [showcaseContentMigrationKey]: true
        },
        showCounter: true,
        showPagination: false
      }
    ),
    homeWidget(
      "cards_grid",
      "featuresWheelV2",
      2,
      {
        carouselLabel: "Choose a Taskedin feature",
        immersivePresentationLabel: "Taskedin feature explorer",
        eyebrow: "EXPLORE FEATURES",
        title: "Explore every capability from <highlight>one connected view</highlight>",
        cards_grid: cardsForLanguage("en"),
        terminalCard: publicHomeFeaturesV2TerminalEn
      },
      {
        carouselLabel: "اختر ميزة من Taskedin",
        immersivePresentationLabel: "استكشاف مميزات Taskedin",
        eyebrow: "استكشف المميزات",
        title: "استكشف كل ميزة من <highlight>رؤية واحدة مترابطة</highlight>",
        cards_grid: cardsForLanguage("ar"),
        terminalCard: publicHomeFeaturesV2TerminalAr
      },
      {
        initialCardIndex: 0,
        seedMigrations: {
          [publicHomeFeatureMediaMigrationKey]: true,
          [publicHomeRefinementMigrationKey]: true,
          [publicHomeFeaturesV2TerminalMigrationKey]: true
        },
        showTerminalCard: true
      }
    ),
    homeWidget(
      "logo_grid",
      "integrationsOrbit",
      3,
      {
        eyebrow: "INTEGRATIONS",
        title: "Connect Taskedin to the <highlight>tools your team already uses</highlight>",
        description:
          "Shape one connected workflow around the tools your team relies on. Integration availability and official logos remain CMS-managed and require approval before publication.",
        primaryCtaLabel: "Start Free Trial",
        mapLabel: "Illustrative Taskedin integration map",
        hubLabel: "Taskedin hub",
        integrations: [
          { id: "calendars", iconKey: "calendar", title: "Calendars" },
          { id: "file-storage", iconKey: "cloud", title: "File storage" },
          { id: "messaging", iconKey: "messaging", title: "Messaging" },
          { id: "crm", iconKey: "database", title: "CRM" },
          { id: "analytics", iconKey: "analytics", title: "Analytics" },
          { id: "automation", iconKey: "automation", title: "Automation" }
        ]
      },
      {
        eyebrow: "التكاملات",
        title: "اربط Taskedin <highlight>بالأدوات التي يعتمد عليها فريقك</highlight>",
        description:
          "صمّم تدفق عمل مترابطًا حول الأدوات التي يعتمد عليها فريقك. تظل إتاحة التكاملات وشعاراتها الرسمية مُدارة من لوحة التحكم وتتطلب الاعتماد قبل النشر.",
        primaryCtaLabel: "ابدأ التجربة المجانية",
        mapLabel: "خريطة توضيحية لتكاملات Taskedin",
        hubLabel: "مركز Taskedin",
        integrations: [
          { id: "calendars", iconKey: "calendar", title: "التقويمات" },
          { id: "file-storage", iconKey: "cloud", title: "تخزين الملفات" },
          { id: "messaging", iconKey: "messaging", title: "المراسلة" },
          { id: "crm", iconKey: "database", title: "إدارة العملاء" },
          { id: "analytics", iconKey: "analytics", title: "التحليلات" },
          { id: "automation", iconKey: "automation", title: "الأتمتة" }
        ]
      },
      {
        primaryCtaExternalLinkKey: "free_trial",
        seedMigrations: { [publicHomeRefinementMigrationKey]: true }
      }
    ),
    homeWidget(
      "benefits",
      "mediaSplit",
      4,
      {
        eyebrow: "VISIBILITY & REPORTING",
        title: "Turn Daily Work Into Visible Results",
        description:
          "Bring task progress, meeting decisions, reporting, and goals into one shared view so every team knows what needs attention.",
        benefits: [
          {
            id: "visibility-real-time-dashboards",
            title: "Real-Time Dashboards",
            description: "See task progress, team workload, and deadlines at a glance."
          },
          {
            id: "visibility-meeting-accountability",
            title: "Meeting Accountability",
            description: "Decisions from meetings auto-convert to trackable tasks."
          },
          {
            id: "visibility-progress-reports",
            title: "Progress Reports",
            description: "Auto-generated weekly summaries sent to stakeholders."
          },
          {
            id: "visibility-goal-alignment",
            title: "Goal Alignment",
            description: "Link daily work to strategic objectives for full clarity."
          }
        ],
        primaryCtaLabel: "Get Started"
      },
      {
        eyebrow: "الرؤية والتقارير",
        title: "حوّل العمل اليومي إلى نتائج واضحة",
        description:
          "اجمع تقدم المهام وقرارات الاجتماعات والتقارير والأهداف في رؤية مشتركة تساعد كل فريق على معرفة ما يحتاج إلى الانتباه.",
        benefits: [
          {
            id: "visibility-real-time-dashboards",
            title: "لوحات لحظية",
            description: "اطّلع على تقدم المهام وأحمال الفريق والمواعيد بسرعة."
          },
          {
            id: "visibility-meeting-accountability",
            title: "مساءلة الاجتماعات",
            description: "حوّل قرارات الاجتماعات إلى مهام قابلة للمتابعة."
          },
          {
            id: "visibility-progress-reports",
            title: "تقارير التقدم",
            description: "أنشئ ملخصات أسبوعية محلية لأصحاب المصلحة."
          },
          {
            id: "visibility-goal-alignment",
            title: "مواءمة الأهداف",
            description: "اربط العمل اليومي بالأهداف الاستراتيجية بوضوح."
          }
        ],
        primaryCtaLabel: "ابدأ الآن"
      },
      {
        mediaId: mediaIds["home-decision-clarity"],
        primaryCtaExternalLinkKey: "free_trial",
        seedMigrations: { [publicHomeRefinementMigrationKey]: true }
      }
    ),
    homeWidget(
      "benefits",
      "editorialFeature",
      5,
      {
        eyebrow: "FOR LEADERS",
        title: "Turn strategy into visible, accountable execution",
        description:
          "See what is moving, what is blocked, and where leadership attention matters—without chasing status updates. Taskedin connects goals, work, and reporting in one clear operational view.",
        benefits: [],
        primaryCtaLabel: "Get Started Free",
        secondaryCtaLabel: "Explore Features"
      },
      {
        eyebrow: "للقادة",
        title: "حوّل الاستراتيجية إلى تنفيذ واضح ومسؤول",
        description:
          "تابع ما يتقدم، وما تعطل، وأين يحتاج الفريق إلى قرار قيادي—دون ملاحقة تحديثات الحالة. يجمع Taskedin الأهداف والعمل والتقارير في رؤية تشغيلية واحدة وواضحة.",
        benefits: [],
        primaryCtaLabel: "ابدأ مجانًا",
        secondaryCtaLabel: "استكشف المميزات"
      },
      {
        mediaId: mediaIds["home-decision-makers"],
        primaryCtaExternalLinkKey: "free_trial",
        secondaryCtaLink: "/features"
      }
    ),
    homeWidget(
      "feature_listing",
      "capabilityColumns",
      6,
      {
        eyebrow: "PLATFORM CAPABILITIES",
        title: "One platform, built for how teams actually work",
        description:
          "Each module solves a real operational need — together they eliminate chaos and forgotten work.",
        featureHighlights: [
          {
            id: "capability-task-management",
            actionLabel: "Learn more",
            actionLink: "/features/project-task-management",
            title: "Tasks",
            heading: "Task Management",
            description: "Give every task a clear owner, deadline, and status.",
            boardTitle: "Task Board",
            mediaId: mediaIds["home-platform-capabilities"],
            tone: "purple"
          },
          {
            id: "capability-meeting-intelligence",
            actionLabel: "Learn more",
            actionLink: "/features/meetings-decisions",
            title: "Meetings",
            heading: "Meeting Intelligence",
            description:
              "Every meeting creates an automatic record. Action items become tasks assigned to owners before the call ends.",
            boardTitle: "Meeting Intelligence",
            mediaId: mediaIds["home-platform-capabilities"],
            tone: "teal"
          },
          {
            id: "capability-performance-reports",
            actionLabel: "Learn more",
            actionLink: "/features/detailed-reports",
            title: "Reports",
            heading: "Performance Reports",
            description: "See progress, workload, and delivery trends in one place.",
            boardTitle: "Analytics Dashboard",
            mediaId: mediaIds["home-platform-capabilities"],
            tone: "orange"
          },
          {
            id: "capability-accountability-engine",
            actionLabel: "Learn more",
            actionLink: "/features/goals-responsibilities",
            title: "Accountability",
            heading: "Accountability Engine",
            description: "Keep ownership visible with reminders and escalation rules.",
            boardTitle: "Accountability",
            mediaId: mediaIds["home-platform-capabilities"],
            tone: "green"
          },
          {
            id: "capability-workflow-automation",
            actionLabel: "Learn more",
            actionLink: "/features",
            title: "Automation",
            heading: "Workflow Automation",
            description:
              "Move routine handoffs, reminders, and follow-ups forward with clear rules.",
            boardTitle: "Workflow Automation",
            mediaId: mediaIds["home-platform-capabilities"],
            tone: "lavender"
          }
        ],
        primaryCtaLabel: "Get Started →"
      },
      {
        eyebrow: "قدرات المنصة",
        title: "منصة واحدة مصممة لطريقة عمل الفرق فعليًا",
        description: "كل وحدة تعالج احتياجًا تشغيليًا حقيقيًا لتقليل الفوضى والعمل المنسي.",
        featureHighlights: [
          {
            id: "capability-task-management",
            actionLabel: "اعرف المزيد",
            actionLink: "/features/project-task-management",
            title: "المهام",
            heading: "إدارة المهام",
            description: "امنح كل مهمة مسؤولًا وموعدًا وحالة واضحة.",
            boardTitle: "لوحة المهام",
            mediaId: mediaIds["home-platform-capabilities"],
            tone: "purple"
          },
          {
            id: "capability-meeting-intelligence",
            actionLabel: "اعرف المزيد",
            actionLink: "/features/meetings-decisions",
            title: "الاجتماعات",
            heading: "ذكاء الاجتماعات",
            description: "ينشئ كل اجتماع سجلًا تلقائيًا وتتحول بنود العمل إلى مهام لأصحابها.",
            boardTitle: "ذكاء الاجتماعات",
            mediaId: mediaIds["home-platform-capabilities"],
            tone: "teal"
          },
          {
            id: "capability-performance-reports",
            actionLabel: "اعرف المزيد",
            actionLink: "/features/detailed-reports",
            title: "التقارير",
            heading: "تقارير الأداء",
            description: "شاهد التقدم والأحمال واتجاهات التسليم في مكان واحد.",
            boardTitle: "لوحة التحليلات",
            mediaId: mediaIds["home-platform-capabilities"],
            tone: "orange"
          },
          {
            id: "capability-accountability-engine",
            actionLabel: "اعرف المزيد",
            actionLink: "/features/goals-responsibilities",
            title: "المساءلة",
            heading: "محرك المساءلة",
            description: "حافظ على وضوح المسؤولية بالتذكيرات وقواعد التصعيد.",
            boardTitle: "المساءلة",
            mediaId: mediaIds["home-platform-capabilities"],
            tone: "green"
          },
          {
            id: "capability-workflow-automation",
            actionLabel: "اعرف المزيد",
            actionLink: "/features",
            title: "الأتمتة",
            heading: "أتمتة سير العمل",
            description: "حرّك عمليات التسليم والتذكيرات والمتابعات المتكررة بقواعد واضحة.",
            boardTitle: "أتمتة سير العمل",
            mediaId: mediaIds["home-platform-capabilities"],
            tone: "lavender"
          }
        ],
        primaryCtaLabel: "ابدأ الآن ←"
      },
      { initialCapabilityIndex: 1, primaryCtaExternalLinkKey: "free_trial" }
    ),
    homeWidget(
      "feature_listing",
      "useCasesSlider",
      7,
      {
        carouselLabel: "Taskedin use cases",
        eyebrow: "USE CASES",
        nextLabel: "Next use case",
        previousLabel: "Previous use case",
        primaryCtaLabel: "See all →",
        slideLabel: "Use case",
        title: "Solve Every Work Challenge <highlight>with Taskedin</highlight>",
        description: "Each module solves a real operational need - together they eliminate chaos.",
        featureHighlights: useCasesForLanguage("en")
      },
      {
        carouselLabel: "حالات استخدام Taskedin",
        eyebrow: "حالات الاستخدام",
        nextLabel: "حالة الاستخدام التالية",
        previousLabel: "حالة الاستخدام السابقة",
        primaryCtaLabel: "عرض الكل ←",
        slideLabel: "حالة",
        title: "عالج تحديات العمل <highlight>مع Taskedin</highlight>",
        description: "تعالج كل وحدة احتياجًا تشغيليًا حقيقيًا وتساعد الفرق على تقليل الفوضى.",
        featureHighlights: useCasesForLanguage("ar")
      },
      {
        autoplay: true,
        autoplayIntervalMs: 3000,
        loop: true,
        primaryCtaLink: "/features",
        seedMigrations: { [publicHomeRefinementMigrationKey]: true }
      }
    ),
    homeWidget(
      "pricing_teaser",
      "default",
      8,
      {
        eyebrow: "TASKEDIN PRICING",
        title: "Choose the plan that moves work forward",
        description:
          "Start with the modules your team needs now, then move to deeper automation, reporting, and governance as you grow.",
        billing: {
          monthlyLabel: "Monthly",
          yearlyLabel: "Yearly"
        },
        monthlyPeriodLabel: "/ month",
        yearlyPeriodLabel: "/ year",
        annualBillingLabel: "Billed annually at",
        saveLabel: "Save",
        offerLabel: "Taskedin seasonal offer",
        offerEndsLabel: "Offer ends",
        beforePriceLabel: "Previous price",
        currentPriceLabel: "Current price",
        featuresLabel: "Included features",
        missingPriceLabel: "Contact us",
        popularLabel: "Most popular",
        pricingNote: "Need help choosing? Compare every feature or talk with the Taskedin team.",
        primaryCtaLabel: "Compare all plans"
      },
      {
        eyebrow: "باقات TASKEDIN",
        title: "اختر الباقة التي تدفع العمل إلى الأمام",
        description:
          "ابدأ بالوحدات التي يحتاجها فريقك اليوم ثم انتقل إلى أتمتة وتقارير وحوكمة أعمق مع نمو العمل.",
        billing: {
          monthlyLabel: "شهري",
          yearlyLabel: "سنوي"
        },
        monthlyPeriodLabel: "/ شهر",
        yearlyPeriodLabel: "/ سنة",
        annualBillingLabel: "تُدفع سنويًا بقيمة",
        saveLabel: "وفر",
        offerLabel: "عرض Taskedin الموسمي",
        offerEndsLabel: "ينتهي العرض",
        beforePriceLabel: "السعر السابق",
        currentPriceLabel: "السعر الحالي",
        featuresLabel: "المميزات المشمولة",
        missingPriceLabel: "تواصل معنا",
        popularLabel: "الأكثر شيوعًا",
        pricingNote: "تحتاج إلى مساعدة في الاختيار؟ قارن كل المميزات أو تواصل مع فريق Taskedin.",
        primaryCtaLabel: "قارن كل الباقات"
      },
      {
        defaultBillingPeriod: "yearly",
        pricingDisplayMode: "annualSavings",
        primaryCtaLink: "/pricing",
        showBillingToggle: true
      }
    ),
    homeWidget(
      "cards_grid",
      "solutionTabs",
      9,
      {
        eyebrow: "SOLUTIONS",
        title: "Solutions for every <highlight>team.</highlight>",
        description:
          "Keep your teams aligned and work moving with purpose-built solutions for every function, connected on one intelligent platform",
        solutions: [
          {
            tabLabel: "PMO & Ops",
            title: "Deliver strategic initiatives on time with clarity and predictability",
            eyebrow: "PROJECT MANAGEMENT",
            ctaLabel: "Get Started →",
            externalLinkKey: "free_trial",
            tags: [
              "Task boards",
              "Project tracking",
              "Team workspaces",
              "Progress reports",
              "AI insights",
              "Custom workflows"
            ],
            visual: {
              title: "My Projects",
              workspaceTitle: "Team Workspaces",
              insightTitle: "AI Insights",
              riskLabel: "Risk Score",
              riskValue: "72%",
              delayLabel: "Predicted Delay",
              delayValue: "-2 Days",
              items: [
                "Inventory Refresh",
                "Q3 Logistics Audit",
                "Global Sourcing Hub",
                "AI Integration"
              ]
            }
          },
          {
            tabLabel: "Marketing",
            title: "Marketing",
            eyebrow: "CAMPAIGN OPERATIONS",
            description: "Coordinate campaigns, content, and launch calendars in one workspace.",
            tags: ["Campaign plans", "Content calendar", "Approvals"],
            visual: {
              title: "Campaigns",
              workspaceTitle: "Campaign Workspaces",
              insightTitle: "Campaign Insights",
              riskLabel: "Readiness",
              riskValue: "84%",
              delayLabel: "Launch Window",
              delayValue: "On Track",
              items: ["Launch brief", "Creative review", "Regional rollout"]
            }
          },
          {
            tabLabel: "Sales & Revenue",
            title: "Sales & Revenue",
            eyebrow: "REVENUE OPERATIONS",
            description: "Keep opportunities, handoffs, and forecasts visible across the team.",
            tags: ["Pipeline", "Forecasts", "Handoffs"],
            visual: {
              title: "Revenue Board",
              workspaceTitle: "Revenue Workspaces",
              insightTitle: "Forecast Insights",
              riskLabel: "Coverage",
              riskValue: "76%",
              delayLabel: "Forecast",
              delayValue: "+12%",
              items: ["New leads", "Qualified", "Negotiation"]
            }
          },
          {
            tabLabel: "IT & Support",
            title: "IT & Support",
            eyebrow: "SERVICE OPERATIONS",
            description: "Route requests, prioritize incidents, and keep service levels clear.",
            tags: ["Requests", "Incidents", "SLAs"],
            visual: {
              title: "Support Queue",
              workspaceTitle: "Service Workspaces",
              insightTitle: "Service Insights",
              riskLabel: "SLA Health",
              riskValue: "91%",
              delayLabel: "Response",
              delayValue: "18 min",
              items: ["Access request", "Incident review", "Device setup"]
            }
          },
          {
            tabLabel: "Product & Engineering",
            title: "Product & Engineering",
            eyebrow: "PRODUCT DELIVERY",
            description: "Plan releases, connect dependencies, and ship with shared context.",
            tags: ["Roadmaps", "Sprints", "Releases"],
            visual: {
              title: "Release Plan",
              workspaceTitle: "Product Workspaces",
              insightTitle: "Delivery Insights",
              riskLabel: "Sprint Health",
              riskValue: "88%",
              delayLabel: "Release",
              delayValue: "On Track",
              items: ["Discovery", "Build", "Launch"]
            }
          }
        ]
      },
      {
        eyebrow: "الحلول",
        title: "حلول لكل <highlight>فريق.</highlight>",
        description: "حافظ على اتساق الفرق واستمرار العمل بحلول مترابطة لكل وظيفة.",
        solutions: [
          {
            tabLabel: "إدارة المشروعات والعمليات",
            title: "نفّذ المبادرات الاستراتيجية في موعدها بوضوح وتوقع دقيق",
            eyebrow: "إدارة المشروعات",
            ctaLabel: "ابدأ الآن ←",
            externalLinkKey: "free_trial",
            tags: [
              "لوحات المهام",
              "تتبع المشروعات",
              "مساحات الفرق",
              "تقارير التقدم",
              "رؤى ذكية",
              "تدفقات مخصصة"
            ],
            visual: {
              title: "مشروعاتي",
              workspaceTitle: "مساحات الفرق",
              insightTitle: "رؤى ذكية",
              riskLabel: "درجة المخاطر",
              riskValue: "72%",
              delayLabel: "التأخير المتوقع",
              delayValue: "يومان",
              items: [
                "تحديث المخزون",
                "تدقيق الربع الثالث",
                "التوريد العالمي",
                "تكامل الذكاء الاصطناعي"
              ]
            }
          },
          {
            tabLabel: "التسويق",
            title: "التسويق",
            eyebrow: "عمليات الحملات",
            description: "نسّق الحملات والمحتوى ومواعيد الإطلاق في مساحة واحدة.",
            tags: ["خطط الحملات", "تقويم المحتوى", "الموافقات"],
            visual: {
              title: "الحملات",
              workspaceTitle: "مساحات الحملات",
              insightTitle: "رؤى الحملات",
              riskLabel: "الجاهزية",
              riskValue: "84%",
              delayLabel: "موعد الإطلاق",
              delayValue: "في الموعد",
              items: ["موجز الإطلاق", "مراجعة الإبداع", "النشر الإقليمي"]
            }
          },
          {
            tabLabel: "المبيعات والإيرادات",
            title: "المبيعات والإيرادات",
            eyebrow: "عمليات الإيرادات",
            description: "اجعل الفرص والتسليمات والتوقعات واضحة للفريق.",
            tags: ["المسار", "التوقعات", "التسليمات"],
            visual: {
              title: "لوحة الإيرادات",
              workspaceTitle: "مساحات الإيرادات",
              insightTitle: "رؤى التوقعات",
              riskLabel: "التغطية",
              riskValue: "76%",
              delayLabel: "التوقع",
              delayValue: "+12%",
              items: ["عملاء جدد", "مؤهل", "تفاوض"]
            }
          },
          {
            tabLabel: "تقنية المعلومات والدعم",
            title: "تقنية المعلومات والدعم",
            eyebrow: "عمليات الخدمة",
            description: "وجّه الطلبات وحدد أولوية الحوادث ووضّح مستويات الخدمة.",
            tags: ["الطلبات", "الحوادث", "اتفاقيات الخدمة"],
            visual: {
              title: "قائمة الدعم",
              workspaceTitle: "مساحات الخدمة",
              insightTitle: "رؤى الخدمة",
              riskLabel: "سلامة الخدمة",
              riskValue: "91%",
              delayLabel: "الاستجابة",
              delayValue: "18 دقيقة",
              items: ["طلب وصول", "مراجعة حادث", "إعداد جهاز"]
            }
          },
          {
            tabLabel: "المنتج والهندسة",
            title: "المنتج والهندسة",
            eyebrow: "تسليم المنتج",
            description: "خطط للإصدارات واربط الاعتماديات وشارك السياق.",
            tags: ["الخرائط", "السباقات", "الإصدارات"],
            visual: {
              title: "خطة الإصدار",
              workspaceTitle: "مساحات المنتج",
              insightTitle: "رؤى التسليم",
              riskLabel: "سلامة الدورة",
              riskValue: "88%",
              delayLabel: "الإصدار",
              delayValue: "في الموعد",
              items: ["اكتشاف", "بناء", "إطلاق"]
            }
          }
        ]
      }
    ),
    homeWidget(
      "app_store_links",
      "mobileShowcase",
      10,
      {
        title: "Take Taskedin with you — work smarter on the go",
        description:
          "Access projects, team updates, and client data from anywhere. Seamlessly sync your tasks and keep productivity high even when you're away from your desk.",
        mediaAlt: "Taskedin mobile app preview — local development placeholder.",
        qrLabel: "Scan to Download",
        qrDescription: "iOS & Android"
      },
      {
        title: "اصطحب Taskedin معك واعمل بذكاء أثناء التنقل",
        description: "تابع المشروعات وتحديثات الفريق من أي مكان وحافظ على مزامنة مهامك وإنتاجيتك.",
        mediaAlt: "معاينة تطبيق Taskedin للجوال — عنصر نائب للتطوير المحلي.",
        qrLabel: "امسح للتحميل",
        qrDescription: "iOS وAndroid"
      },
      {
        mediaId: mediaIds["home-mobile-showcase"],
        appStoreBadgeMediaId: mediaIds["app-store-badge-apple"],
        googlePlayBadgeMediaId: mediaIds["app-store-badge-google"],
        googlePlayExternalLinkKey: "google_play",
        appStoreExternalLinkKey: "app_store",
        seedMigrations: { [publicHomeMobileShowcaseMigrationKey]: true }
      }
    ),
    homeWidget(
      "logo_grid",
      "default",
      11,
      {
        eyebrow: "TRUSTED BY ORGANIZATIONS",
        title: "Used by <highlight>Teams</highlight> Across Industries",
        description: "Join leading organizations transforming their workflow with Taskedin",
        logos: buildPublicHomeLogoShowcase("en"),
        metrics: buildPublicHomeLogoMetrics("en"),
        metricsLabel: "Taskedin sample workspace at a glance"
      },
      {
        eyebrow: "موثوق لدى المؤسسات",
        title: "تستخدمه <highlight>فرق</highlight> في قطاعات متعددة",
        description: "نماذج شعارات محلية مؤقتة تنتظر اعتماد المحتوى قبل النشر.",
        logos: buildPublicHomeLogoShowcase("ar"),
        metrics: buildPublicHomeLogoMetrics("ar"),
        metricsLabel: "مساحة Taskedin النموذجية بالأرقام"
      },
      { seedMigrations: { [publicHomeLogoMarqueeV2MigrationKey]: true } }
    ),
    homeWidget(
      "cards_grid",
      "testimonialCarousel",
      12,
      {
        eyebrow: "Sample team stories",
        title: "How teams can work with more clarity",
        description:
          "Six representative workflows show how Taskedin brings tasks, collaboration, and reporting into one shared context.",
        testimonials: buildPublicHomeTestimonials("en")
      },
      {
        eyebrow: "قصص فرق نموذجية",
        title: "كيف تعمل الفرق بوضوح أكبر",
        description:
          "ستة سيناريوهات عمل نموذجية توضح كيف تجمع Taskedin المهام والتعاون والتقارير في سياق واحد.",
        testimonials: buildPublicHomeTestimonials("ar")
      },
      {
        autoplay: true,
        autoplayIntervalMs: 6_000,
        loop: true,
        seedMigrations: { [publicHomeTestimonialsV1MigrationKey]: true }
      }
    ),
    homeWidget(
      "blog_listing",
      "default",
      13,
      {
        eyebrow: "BLOG",
        title: "From Our Blog",
        description:
          "Insights on language workflows, localization, and how teams collaborate across borders.",
        readMoreLabel: "Read article",
        readingTimeLabel: "{minutes} min read",
        primaryCtaLabel: "View All Blogs →"
      },
      {
        eyebrow: "المدونة",
        title: "من مدونتنا",
        description: "رؤى محلية حول تدفقات العمل والتعاون بين الفرق عبر المناطق.",
        readMoreLabel: "اقرأ المقال",
        readingTimeLabel: "{minutes} دقائق قراءة",
        primaryCtaLabel: "عرض كل المقالات ←"
      },
      { primaryCtaLink: "/blogs" }
    ),
    homeWidget(
      "company_profile_download",
      "default",
      14,
      {
        title: "Download Company Profile",
        description:
          "Learn more about Taskedin - our vision, solutions, and client success stories.",
        buttonLabel: "Download PDF ↓"
      },
      {
        title: "تحميل ملف الشركة",
        description: "تعرّف على رؤية Taskedin وحلولها بعد توفير الملف الرسمي واعتماده.",
        buttonLabel: "تحميل ملف PDF ↓"
      },
      {
        backgroundMediaId: mediaIds["home-company-profile-background"],
        brandMediaId: mediaIds["brand-logo-mark"]
      }
    ),
    homeWidget(
      "faq_accordion",
      "default",
      15,
      {
        eyebrow: "FAQs",
        title: "Frequently Asked Questions",
        description: "Find answers to the most common questions about Taskedin.",
        primaryCtaLabel: "View All FAQs →"
      },
      {
        eyebrow: "الأسئلة الشائعة",
        title: "الأسئلة الأكثر شيوعًا",
        description: "تعرّف على إجابات الأسئلة الشائعة حول Taskedin ضمن المحتوى المحلي.",
        primaryCtaLabel: "عرض كل الأسئلة ←"
      },
      {
        faqColumnOneIds: publicHomeFaqColumnIds.columnOneIds,
        faqColumnTwoIds: publicHomeFaqColumnIds.columnTwoIds,
        primaryCtaLink: "/faqs"
      }
    ),
    homeWidget(
      "app_store_links",
      "storeDownload",
      16,
      {
        title: "Take Taskedin Everywhere",
        primaryCtaLabel: "Download for iOS",
        secondaryCtaLabel: "Get it on Android",
        description: "Available on iOS and Android. Manage your team on the go.",
        mediaAlt: "Taskedin workspace shown across desktop, laptop, tablet, and mobile devices."
      },
      {
        title: "خذ Taskedin معك في كل مكان",
        primaryCtaLabel: "تحميل للآيفون",
        secondaryCtaLabel: "تحميل لأندرويد",
        description: "متاح على iOS وAndroid لإدارة فريقك أثناء التنقل بعد توفير الروابط الرسمية.",
        mediaAlt: "مساحة عمل Taskedin معروضة على سطح المكتب والحاسوب والجهاز اللوحي والجوال."
      },
      {
        googlePlayExternalLinkKey: "google_play",
        appStoreExternalLinkKey: "app_store",
        mediaId: mediaIds["home-store-download-devices"],
        primaryCtaExternalLinkKey: "app_store",
        secondaryCtaExternalLinkKey: "google_play",
        seedMigrations: { [publicHomeDownloadCtaV2MigrationKey]: true }
      }
    ),
    homeWidget(
      "cta_banner",
      "default",
      17,
      {
        title: "Need Help? We're Here for You.",
        description: "Our support team is available to help you get the most out of Taskedin.",
        supportNote: "Get product guidance, setup help, and answers when you need them.",
        benefits: ["Free Forever", "No Credit Card", "Ready in Seconds"],
        primaryCtaLabel: "Contact Support",
        secondaryCtaLabel: "Start Free Trial →"
      },
      {
        title: "تحتاج إلى مساعدة؟ نحن هنا من أجلك.",
        description: "فريق الدعم مستعد لمساعدتك على الاستفادة من Taskedin ضمن الإعداد المحلي.",
        supportNote: "احصل على إرشادات للمنتج ومساعدة في الإعداد وإجابات وقتما تحتاجها.",
        benefits: ["مجاني دائمًا", "لا تتطلب بطاقة", "جاهز خلال ثوانٍ"],
        primaryCtaLabel: "تواصل مع الدعم",
        secondaryCtaLabel: "ابدأ التجربة المجانية ←"
      },
      {
        primaryCtaExternalLinkKey: "app_support_form",
        secondaryCtaExternalLinkKey: "free_trial",
        brandMediaId: mediaIds["brand-logo-mark"],
        seedMigrations: {
          [publicHomeDownloadCtaV2MigrationKey]: true,
          [publicHomeDownloadCtaV3MigrationKey]: true
        }
      }
    )
  ];

  const solutionTabs = widgets.find(
    (widget) => widget.key === "cards_grid" && widget.config.presentation.preset === "solutionTabs"
  );
  if (solutionTabs) {
    solutionTabs.contentEn = {
      ...solutionTabs.contentEn,
      carouselLabel: "Taskedin solution gallery",
      previousLabel: "Previous image",
      nextLabel: "Next image",
      slideLabel: "Image",
      solutions: buildPublicHomeSolutionTabs("en", mediaIds)
    };
    solutionTabs.contentAr = {
      ...solutionTabs.contentAr,
      carouselLabel: "معرض حلول Taskedin",
      previousLabel: "الصورة السابقة",
      nextLabel: "الصورة التالية",
      slideLabel: "صورة",
      solutions: buildPublicHomeSolutionTabs("ar", mediaIds)
    };
    solutionTabs.config = {
      ...solutionTabs.config,
      autoplay: true,
      autoplayIntervalMs: 5_000,
      seedMigrations: { [publicHomeSolutionTabsV2MigrationKey]: true }
    };
  }

  return widgets;
}
import {
  showcaseContentMigrationKey,
  taskedinShowcaseCapabilities
} from "./showcase-slider-migration.ts";
import {
  buildPublicHomeSolutionTabs,
  publicHomeSolutionTabsV2MigrationKey
} from "./public-home-solution-tabs-v2-migration.ts";
import {
  buildPublicHomeLogoMetrics,
  buildPublicHomeLogoShowcase,
  publicHomeLogoMarqueeV2MigrationKey
} from "./public-home-logo-marquee-migration.ts";
