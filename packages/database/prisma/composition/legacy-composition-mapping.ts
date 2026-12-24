import type { PagePurpose } from "@taskedin/shared-types-validation";

const legacyTemplatePurposes: Readonly<Record<string, PagePurpose>> = {
  home_template: "HOME",
  standard_page_template: "STANDARD",
  about_template: "ABOUT",
  features_index_template: "FEATURES_INDEX",
  feature_detail_template: "FEATURE_DETAIL",
  blog_index_template: "BLOG_INDEX",
  blog_post_template: "BLOG_POST",
  pricing_template: "PRICING",
  contact_template: "CONTACT",
  faq_template: "FAQ",
  onboarding_template: "ONBOARDING",
  policy_template: "POLICY",
  not_found_template: "NOT_FOUND",
  blank_page_template: "STANDARD"
};

const rendererArabicNames = {
  hero: "واجهة رئيسية",
  inner_hero: "واجهة داخلية",
  rich_text: "نص منسق",
  cards_grid: "شبكة بطاقات",
  logo_grid: "شبكة شعارات",
  feature_listing: "قائمة المميزات",
  feature_detail_hero: "واجهة تفاصيل الميزة",
  problem_solved: "المشكلة المعالجة",
  how_it_works: "كيفية العمل",
  benefits: "الفوائد",
  media_gallery: "معرض الوسائط",
  pricing_teaser: "لمحة الأسعار",
  pricing_plans: "خطط الأسعار",
  comparison_table: "جدول المقارنة",
  faq_accordion: "قائمة الأسئلة الشائعة",
  blog_listing: "قائمة المدونة",
  blog_post_content: "محتوى المقال",
  feature_guide: "دليل الميزة",
  cta_banner: "دعوة إجراء",
  contact_info: "بيانات التواصل",
  service_request_form: "نموذج طلب الخدمة",
  app_store_links: "روابط متاجر التطبيقات",
  company_profile_download: "تنزيل ملف الشركة",
  our_platforms: "منصاتنا",
  onboarding_videos: "فيديوهات دليل الاستخدام",
  policy_rich_text: "مستند السياسة",
  status_message: "رسالة حالة"
} as const;

type RendererKey = keyof typeof rendererArabicNames;

export function legacyTemplatePurpose(key: string): PagePurpose {
  return legacyTemplatePurposes[key] ?? "STANDARD";
}

export function presentationPreset(config: unknown): string {
  if (!isRecord(config) || !isRecord(config.presentation)) {
    return "default";
  }

  return typeof config.presentation.preset === "string" ? config.presentation.preset : "default";
}

export function blockIdentityKey(input: {
  purpose: PagePurpose;
  rendererKey: string;
  preset: string;
}): string {
  if (input.rendererKey === "inner_hero" && input.preset === "contactHero")
    return "contact.inner_hero.contactHero";
  if (
    input.purpose === "ABOUT" &&
    input.rendererKey === "benefits" &&
    input.preset === "mediaSplit"
  )
    return "home.benefits.mediaSplit";
  if (input.purpose === "FEATURES_INDEX") {
    if (input.rendererKey === "rich_text" && input.preset === "aboutStory")
      return "about.rich_text.aboutStory";
    if (input.rendererKey === "app_store_links" && input.preset === "storeDownload")
      return "home.app_store_links.storeDownload";
  }
  return `${input.purpose.toLowerCase()}.${input.rendererKey}.${input.preset}`;
}

export function fallbackBlockNames(
  rendererKey: string,
  preset: string
): { nameAr: string; nameEn: string } {
  if (!isRendererKey(rendererKey)) {
    throw new Error(`Unknown renderer key: ${rendererKey}`);
  }

  const suffix = preset === "default" ? "" : ` — ${preset}`;
  return {
    nameAr: `${rendererArabicNames[rendererKey]}${suffix}`,
    nameEn: `${humanizeRendererKey(rendererKey)}${suffix}`
  };
}

export function compositionMatchesTemplate(
  pageBlockIdentities: readonly string[],
  templateBlockIdentities: readonly string[]
): boolean {
  return (
    pageBlockIdentities.length === templateBlockIdentities.length &&
    pageBlockIdentities.every((identity, index) => identity === templateBlockIdentities[index])
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isRendererKey(value: string): value is RendererKey {
  return Object.hasOwn(rendererArabicNames, value);
}

function humanizeRendererKey(rendererKey: RendererKey): string {
  return rendererKey
    .split("_")
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}
