import { featureWorkflowSections } from "./feature-workflow-sections.ts";
import { publicFeatureDetailSeeds } from "./public-feature-details.ts";
import type {
  PublicFeatureCategoryKey,
  PublicFeatureDetailSeed
} from "./public-feature-detail-types.ts";

type JsonObject = Record<string, unknown>;

export type { PublicFeatureCategoryKey } from "./public-feature-detail-types.ts";

export const publicFeatureCategorySeeds = [
  {
    key: "task-management",
    nameAr: "إدارة المهام",
    nameEn: "Task Management",
    slugAr: "task-management",
    slugEn: "task-management"
  },
  {
    key: "projects-workspaces",
    nameAr: "المشاريع ومساحات العمل",
    nameEn: "Projects & Workspaces",
    slugAr: "projects-workspaces",
    slugEn: "projects-workspaces"
  },
  {
    key: "meetings",
    nameAr: "الاجتماعات",
    nameEn: "Meetings",
    slugAr: "meetings",
    slugEn: "meetings"
  },
  {
    key: "reports-dashboards",
    nameAr: "التقارير ولوحات المعلومات",
    nameEn: "Reports & Dashboards",
    slugAr: "reports-dashboards",
    slugEn: "reports-dashboards"
  },
  {
    key: "team-performance",
    nameAr: "أداء الفريق",
    nameEn: "Team Performance",
    slugAr: "team-performance",
    slugEn: "team-performance"
  },
  {
    key: "communication",
    nameAr: "التواصل",
    nameEn: "Communication",
    slugAr: "communication",
    slugEn: "communication"
  },
  {
    key: "administration",
    nameAr: "الإدارة",
    nameEn: "Administration",
    slugAr: "administration",
    slugEn: "administration"
  }
] as const;

export const publicFeatureCtaLabels = {
  ar: "اعرف المزيد",
  en: "Learn More"
} as const;

export const publicFeaturePageSeeds = publicFeatureDetailSeeds;
export type PublicHomeFeatureMetadataSeed = Pick<
  PublicFeatureDetailSeed,
  "pageKey" | "categoryKey" | "summaryEn" | "summaryAr" | "iconKey"
>;
export const publicHomeFeatureMetadataSeeds: readonly PublicHomeFeatureMetadataSeed[] = [];

export const publicFeaturesIndexWidgetKeys = [
  "inner_hero",
  "feature_listing",
  "rich_text",
  "app_store_links",
  "cta_banner"
] as const;

export const publicFeaturesSeo = {
  metaTitleAr: "مميزات Taskedin | إدارة العمل للفرق العربية",
  metaTitleEn: "Taskedin Features | Arabic-First Work Management",
  metaDescriptionAr:
    "استكشف مميزات Taskedin لإدارة المهام والمشاريع والاجتماعات والتقارير وأداء الفريق ضمن منصة واحدة ثنائية اللغة.",
  metaDescriptionEn:
    "Explore Taskedin features for tasks, projects, meetings, reporting, and team performance in one bilingual work management platform."
} as const;

export function isLegacyFeaturesIndexComposition(
  widgets: readonly { key: string; config?: unknown }[]
) {
  if (widgets.length === 0) return true;
  if (widgets.length !== 2) return false;
  if (widgets[0]?.key !== "inner_hero" || widgets[1]?.key !== "feature_listing") return false;
  const hasSeedMarker = widgets.some(
    (widget) =>
      widget.config !== null &&
      typeof widget.config === "object" &&
      !Array.isArray(widget.config) &&
      (widget.config as JsonObject).localPlaceholder === true
  );
  if (!hasSeedMarker) return false;
  return widgets.every((widget) => {
    const config = widget.config;
    if (!config || typeof config !== "object" || Array.isArray(config)) return true;
    const presentation = (config as JsonObject).presentation;
    if (!presentation || typeof presentation !== "object" || Array.isArray(presentation))
      return true;
    const preset = (presentation as JsonObject).preset;
    return preset === undefined || preset === "default";
  });
}

export interface PublicFeaturesIndexWidgetSeed {
  key: (typeof publicFeaturesIndexWidgetKeys)[number];
  ordering: number;
  contentAr: JsonObject;
  contentEn: JsonObject;
  config: JsonObject;
  status: "ACTIVE";
}

export function buildPublicFeaturesIndexSeed(
  categoryIds: ReadonlyMap<PublicFeatureCategoryKey, string>,
  heroMediaId?: string,
  devicesMediaId?: string
): PublicFeaturesIndexWidgetSeed[] {
  const filterCategoryIds = [
    "task-management",
    "projects-workspaces",
    "meetings",
    "reports-dashboards",
    "team-performance",
    "communication",
    "administration"
  ].map((key) => {
    const id = categoryIds.get(key as PublicFeatureCategoryKey);
    if (!id) throw new Error(`Missing Features category id for ${key}.`);
    return id;
  });

  return [
    {
      key: "inner_hero",
      ordering: 0,
      contentEn: {
        eyebrow: "Features directory",
        title:
          "Everything your team needs to [manage work / plan projects / run meetings / track progress]",
        description:
          "Assign tasks, capture decisions and see which projects need your attention in one workspace.",
        exploreLabel: "Explore features",
        primaryCtaLabel: "Start Free Trial",
        secondaryCtaLabel: "Talk to Sales"
      },
      contentAr: {
        eyebrow: "دليل المميزات",
        title:
          "كل ما يحتاجه فريقك [لإدارة العمل / لتخطيط المشاريع / لتنظيم الاجتماعات / لمتابعة التقدّم]",
        description:
          "وزّع المهام، وسجّل قرارات الاجتماعات، واعرف أي المشاريع يحتاج إلى متابعتك من مساحة عمل واحدة.",
        exploreLabel: "استكشف المميزات",
        primaryCtaLabel: "ابدأ التجربة المجانية",
        secondaryCtaLabel: "تحدث مع فريق المبيعات"
      },
      config: {
        localPlaceholder: true,
        ...(heroMediaId ? { mediaId: heroMediaId } : {}),
        primaryCtaExternalLinkKey: "free_trial",
        secondaryCtaLink: "/contact-us",
        showBreadcrumbs: true,
        presentation: {
          widgetKey: "inner_hero",
          preset: "featuresIndexHero",
          alignment: "start",
          background: "none",
          density: "spacious",
          intensity: 35,
          layout: "stack",
          mediaPosition: "none",
          motion: "reveal"
        }
      },
      status: "ACTIVE"
    },
    {
      key: "feature_listing",
      ordering: 1,
      contentEn: {
        searchLabel: "Search features",
        filterLabel: "Filter by category:",
        allLabel: "All",
        learnMoreLabel: "Learn More",
        emptyStateLabel: "No published features in this category."
      },
      contentAr: {
        searchLabel: "ابحث عن ميزة",
        filterLabel: "تصفية حسب التصنيف:",
        allLabel: "الكل",
        learnMoreLabel: "اعرف المزيد",
        emptyStateLabel: "لا توجد ميزات منشورة في هذا التصنيف."
      },
      config: {
        localPlaceholder: true,
        sourceMode: "publishedFeatures",
        filterCategoryIds,
        presentation: {
          widgetKey: "feature_listing",
          preset: "featuresIndexGrid",
          alignment: "center",
          background: "none",
          density: "comfortable",
          intensity: 20,
          layout: "grid",
          mediaPosition: "none",
          motion: "none"
        }
      },
      status: "ACTIVE"
    },
    ...featureWorkflowSections(devicesMediaId),
    {
      key: "cta_banner",
      ordering: 4,
      contentEn: {
        title: "Ready to try Taskedin with your team?",
        description: "Start a free trial or talk to our team about the way you work.",
        primaryCtaLabel: "Start Free Trial",
        secondaryCtaLabel: "Contact Us"
      },
      contentAr: {
        title: "هل تود تجربة Taskedin مع فريقك؟",
        description: "ابدأ تجربتك المجانية أو تحدّث مع فريقنا عن احتياجات العمل لديك.",
        primaryCtaLabel: "ابدأ التجربة المجانية",
        secondaryCtaLabel: "تواصل معنا"
      },
      config: {
        localPlaceholder: true,
        primaryCtaExternalLinkKey: "free_trial",
        secondaryCtaLink: "/contact-us",
        presentation: {
          widgetKey: "cta_banner",
          preset: "featuresIndex",
          alignment: "center",
          background: "none",
          density: "spacious",
          intensity: 25,
          layout: "stack",
          mediaPosition: "none",
          motion: "none"
        }
      },
      status: "ACTIVE"
    }
  ];
}
