import type { PagePurpose } from "@taskedin/shared-types-validation";
import type { PrismaClient } from "@taskedin/database/client";
import { featureDetailTemplates } from "../../../../shared-types-validation/src/feature-detail-templates.ts";

import {
  CUSTOM_CODE_RENDERER_KEY,
  defaultCustomCodeConfig
} from "../../../../shared-types-validation/src/custom-code.ts";
import { fallbackBlockNames } from "../../composition/legacy-composition-mapping.ts";
import { publicAboutDefaultWidgetKeys } from "../public-about.ts";
import { publicBlogsDefaultWidgetKeys, publicBlogsWidgetKeys } from "../public-blogs.ts";
import { publicContactDefaultWidgetKeys, publicContactWidgetKeys } from "../public-contact.ts";
import { publicFaqsDefaultWidgetKeys, publicFaqsWidgetKeys } from "../public-faqs.ts";
import { publicFeaturesIndexWidgetKeys } from "../public-features.ts";
import { publicFeatureDetailWidgetKeys } from "../public-feature-details.ts";
import {
  publicOnboardingDefaultWidgetKeys,
  publicOnboardingWidgetKeys
} from "../public-onboarding.ts";
import { publicPolicyDefaultWidgetKeys, publicPolicyWidgetKeys } from "../public-policy.ts";
import { publicPricingDefaultWidgetKeys, publicPricingWidgetKeys } from "../public-pricing.ts";

export const rendererKeys = [
  "hero",
  "inner_hero",
  "rich_text",
  "cards_grid",
  "logo_grid",
  "feature_listing",
  "feature_detail_hero",
  "problem_solved",
  "how_it_works",
  "benefits",
  "media_gallery",
  "pricing_teaser",
  "pricing_plans",
  "comparison_table",
  "faq_accordion",
  "blog_listing",
  "blog_post_content",
  "feature_guide",
  "cta_banner",
  "contact_info",
  "service_request_form",
  "app_store_links",
  "company_profile_download",
  "our_platforms",
  "onboarding_videos",
  "policy_rich_text",
  "status_message",
  CUSTOM_CODE_RENDERER_KEY
] as const;

export type RendererKey = (typeof rendererKeys)[number];

export type TemplateCatalogEntry = {
  key: string;
  nameEn: string;
  nameAr: string;
  purpose: PagePurpose;
  requiredRendererKeys: readonly string[];
  defaultRendererKeys: readonly string[];
};

export const templateCatalog: readonly TemplateCatalogEntry[] = [
  template("home_template", "Home Template", "قالب الرئيسية", "HOME"),
  template("standard_page_template", "Standard Page Template", "قالب صفحة قياسية", "STANDARD"),
  template(
    "about_template",
    "About Template",
    "قالب من نحن",
    "ABOUT",
    publicAboutDefaultWidgetKeys
  ),
  template(
    "features_index_template",
    "Features Index Template",
    "قالب قائمة المميزات",
    "FEATURES_INDEX",
    publicFeaturesIndexWidgetKeys
  ),
  ...featureDetailTemplates.map(({ key, nameEn, nameAr, layout }) =>
    template(
      key,
      nameEn,
      nameAr,
      "FEATURE_DETAIL",
      layout === "v2"
        ? ["feature_detail_hero", "feature_guide", "feature_listing", "cta_banner"]
        : publicFeatureDetailWidgetKeys
    )
  ),
  template(
    "blog_index_template",
    "Blog Index Template",
    "قالب قائمة المدونة",
    "BLOG_INDEX",
    publicBlogsWidgetKeys,
    publicBlogsDefaultWidgetKeys
  ),
  template("blog_post_template", "Blog Post Template", "قالب المقال", "BLOG_POST"),
  template(
    "pricing_template",
    "Pricing Template",
    "قالب الأسعار",
    "PRICING",
    publicPricingWidgetKeys,
    publicPricingDefaultWidgetKeys
  ),
  template(
    "contact_template",
    "Contact Template",
    "قالب تواصل معنا",
    "CONTACT",
    publicContactWidgetKeys,
    publicContactDefaultWidgetKeys
  ),
  template(
    "faq_template",
    "FAQ Template",
    "قالب الأسئلة الشائعة",
    "FAQ",
    publicFaqsWidgetKeys,
    publicFaqsDefaultWidgetKeys
  ),
  template(
    "onboarding_template",
    "Onboarding Template",
    "قالب التعريف بالاستخدام",
    "ONBOARDING",
    publicOnboardingWidgetKeys,
    publicOnboardingDefaultWidgetKeys
  ),
  template(
    "policy_template",
    "Policy Template",
    "قالب السياسات",
    "POLICY",
    publicPolicyWidgetKeys,
    publicPolicyDefaultWidgetKeys
  ),
  template(
    "not_found_template",
    "Page Not Found Template",
    "قالب الصفحة غير الموجودة",
    "NOT_FOUND",
    ["status_message"],
    ["status_message"]
  ),
  template("blank_page_template", "Blank Page", "صفحة فارغة", "STANDARD")
];

export async function syncRendererCatalog(prisma: PrismaClient): Promise<void> {
  for (const key of rendererKeys) {
    const isCustomCode = key === CUSTOM_CODE_RENDERER_KEY;
    const names = isCustomCode
      ? {
          nameAr: "HTML / CSS / JavaScript مخصص",
          nameEn: "Custom HTML / CSS / JavaScript"
        }
      : fallbackBlockNames(key, "default");
    const schema =
      key === "feature_guide"
        ? { contract: "feature-guide", version: 1, strict: true }
        : isCustomCode
          ? { contract: "custom-code", version: 1, strict: true }
          : { phase: "development-placeholder", fields: [] };
    await prisma.widgetDefinition.upsert({
      where: { key },
      update: isCustomCode
        ? {
            nameAr: names.nameAr,
            nameEn: names.nameEn,
            category: "custom",
            schema,
            status: "ACTIVE"
          }
        : {},
      create: {
        key,
        nameAr: names.nameAr,
        nameEn: names.nameEn,
        category: isCustomCode ? "custom" : "content",
        schema,
        defaultConfig:
          key === "feature_guide"
            ? { showToc: true, showCopyLink: true }
            : isCustomCode
              ? defaultCustomCodeConfig()
              : { localPlaceholder: true },
        status: "ACTIVE"
      }
    });
  }
}

export async function syncTemplateMetadata(prisma: PrismaClient): Promise<void> {
  for (const entry of templateCatalog) {
    await prisma.template.upsert({
      where: { key: entry.key },
      update: {
        nameAr: entry.nameAr,
        nameEn: entry.nameEn,
        purpose: entry.purpose,
        isSystem: true
      },
      create: {
        key: entry.key,
        nameAr: entry.nameAr,
        nameEn: entry.nameEn,
        purpose: entry.purpose,
        isSystem: true
      }
    });
  }
}

function template(
  key: string,
  nameEn: string,
  nameAr: string,
  purpose: PagePurpose,
  requiredRendererKeys: readonly string[] = [],
  defaultRendererKeys: readonly string[] = requiredRendererKeys
): TemplateCatalogEntry {
  return { key, nameEn, nameAr, purpose, requiredRendererKeys, defaultRendererKeys };
}
