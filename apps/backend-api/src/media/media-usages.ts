import type { PrismaService } from "../database/prisma.service.js";
import { featureCategoryImageUsages, pricingFeatureImageUsages } from "./linked-image-usage.js";

function jsonContainsMediaId(value: unknown, mediaId: string): boolean {
  if (value === mediaId) return true;
  if (Array.isArray(value)) return value.some((item) => jsonContainsMediaId(item, mediaId));
  if (value && typeof value === "object") {
    return Object.values(value).some((item) => jsonContainsMediaId(item, mediaId));
  }
  return false;
}

/** Resolve both explicit relations and nested CMS references for the Admin usage list. */
export async function collectMediaUsages(prisma: PrismaService, id: string) {
  const [
    branding,
    blogPosts,
    pricingModules,
    pricingPlans,
    featureCategories,
    onboardingVideos,
    popupCampaigns,
    popupTypeDefaults,
    pages,
    pageSections,
    footerSections,
    siteSettings,
    navigationItems,
    externalLinks,
    submissions,
    templateSections,
    blockDefinitions,
    featureCardPresentations
  ] = await Promise.all([
    prisma.brandingSettings.findMany(),
    prisma.blogPost.findMany(),
    prisma.pricingModule.findMany({ where: { iconMediaId: id } }),
    pricingFeatureImageUsages(prisma, [id]),
    featureCategoryImageUsages(prisma, [id]),
    prisma.onboardingVideo.findMany(),
    prisma.popupCampaign.findMany({
      where: {
        OR: [
          { sharedMediaId: id },
          { mediaIdAr: id },
          { mediaIdEn: id },
          { contentAr: { path: ["benefits"], array_contains: [{ iconMediaId: id }] } },
          { contentEn: { path: ["benefits"], array_contains: [{ iconMediaId: id }] } }
        ]
      },
      select: { id: true, nameAr: true, nameEn: true }
    }),
    prisma.popupTypeDefaults.findMany({
      where: {
        OR: [
          ...["sharedMediaId", "mediaIdAr", "mediaIdEn"].map((key) => ({
            defaults: { path: [key], equals: id }
          })),
          ...["contentAr", "contentEn"].map((locale) => ({
            defaults: { path: [locale, "benefits"], array_contains: [{ iconMediaId: id }] }
          }))
        ]
      },
      select: { kind: true }
    }),
    prisma.page.findMany(),
    prisma.pageWidget.findMany({ include: { page: true } }),
    prisma.footerSection.findMany(),
    prisma.siteSettings.findMany(),
    prisma.navigationItem.findMany(),
    prisma.externalLink.findMany(),
    prisma.formSubmission.findMany(),
    prisma.templateSection.findMany({ include: { template: true } }),
    prisma.blockDefinition.findMany(),
    prisma.featureCardPresentation.findMany({
      where: {
        OR: ["imageMediaId", "iconMediaId", "mediaId"].flatMap((key) => [
          { contentAr: { path: [key], equals: id } },
          { contentEn: { path: [key], equals: id } }
        ])
      },
      select: {
        id: true,
        feature: { select: { pageId: true, page: { select: { titleEn: true, titleAr: true } } } }
      }
    })
  ]);
  const items: Array<{ href: string; id: string; label: string; type: string }> = [];
  const add = (type: string, usageId: string, label: string, href: string) =>
    items.push({ type, id: usageId, label, href });

  for (const record of branding) {
    if (Object.entries(record).some(([key, value]) => key.endsWith("MediaId") && value === id)) {
      add("Branding", record.id, "Branding settings", "/settings/branding");
    }
  }
  for (const post of blogPosts) {
    if (
      post.coverMediaId === id ||
      jsonContainsMediaId(post.seoJson, id) ||
      jsonContainsMediaId(post.ogJson, id)
    ) {
      add("Blog post", post.id, post.titleEn || post.titleAr, `/content/blog/posts/${post.id}`);
    }
  }
  for (const plan of pricingPlans) {
    add(
      "Pricing plan",
      plan.id,
      plan.nameEn || plan.nameAr,
      `/pricing/plans/${encodeURIComponent(plan.id)}`
    );
  }
  for (const module of pricingModules) {
    add(
      "Pricing module",
      module.id,
      module.nameEn || module.nameAr,
      `/pricing/modules?edit=${encodeURIComponent(module.id)}`
    );
  }
  for (const category of featureCategories) {
    add(
      "Feature category",
      category.id,
      category.nameEn || category.nameAr,
      "/features/categories"
    );
  }
  for (const { id: presentationId, feature } of featureCardPresentations) {
    add(
      "Feature card",
      presentationId,
      feature.page.titleEn || feature.page.titleAr,
      `/features/${feature.pageId}`
    );
  }
  for (const video of onboardingVideos) {
    if (
      video.uploadedMediaId === id ||
      video.thumbnailMediaId === id ||
      jsonContainsMediaId(video.seoJson, id) ||
      jsonContainsMediaId(video.ogJson, id)
    ) {
      add(
        "Onboarding video",
        video.id,
        video.titleEn || video.titleAr,
        `/content/onboarding/videos/${video.id}`
      );
    }
  }
  for (const popup of popupCampaigns) {
    add("Popup campaign", popup.id, popup.nameEn || popup.nameAr, `/popups/${popup.id}`);
  }
  for (const { kind } of popupTypeDefaults) {
    add("Popup type", kind, kind === "OFFER" ? "Offer" : "Contact form", `/popups/types/${kind}`);
  }
  for (const page of pages) {
    if (
      jsonContainsMediaId(page.contentFlags, id) ||
      jsonContainsMediaId(page.seoJson, id) ||
      jsonContainsMediaId(page.ogJson, id)
    ) {
      add("Page", page.id, page.titleEn || page.titleAr, `/pages/${page.id}`);
    }
  }
  for (const section of pageSections) {
    if (
      jsonContainsMediaId(section.contentAr, id) ||
      jsonContainsMediaId(section.contentEn, id) ||
      jsonContainsMediaId(section.config, id)
    ) {
      add(
        "Page Section",
        section.id,
        `${section.page.titleEn || section.page.titleAr} Section`,
        `/pages/${section.pageId}`
      );
    }
  }
  for (const section of footerSections) {
    if (jsonContainsMediaId(section.contentAr, id) || jsonContainsMediaId(section.contentEn, id)) {
      add(
        "Footer",
        section.id,
        section.titleEn || section.titleAr || "Footer section",
        "/site/footer"
      );
    }
  }
  for (const settings of siteSettings) {
    if (jsonContainsMediaId(settings.settingsJson, id)) {
      add("Site settings", settings.id, "Site settings", "/settings/site");
    }
  }
  for (const navigation of navigationItems) {
    if (jsonContainsMediaId(navigation.metadata, id)) {
      add(
        "Navigation",
        navigation.id,
        navigation.labelEn || navigation.labelAr,
        "/site/navigation"
      );
    }
  }
  for (const externalLink of externalLinks) {
    if (jsonContainsMediaId(externalLink.metadata, id)) {
      add(
        "External link",
        externalLink.id,
        externalLink.labelEn || externalLink.labelAr || externalLink.key,
        "/settings/external-links"
      );
    }
  }
  for (const submission of submissions) {
    if (jsonContainsMediaId(submission.attachmentsJson, id)) {
      add(
        "Form submission",
        submission.id,
        submission.fullName,
        `/forms/requests/${submission.id}`
      );
    }
  }
  for (const section of templateSections) {
    if (
      jsonContainsMediaId(section.contentAr, id) ||
      jsonContainsMediaId(section.contentEn, id) ||
      jsonContainsMediaId(section.config, id)
    ) {
      add(
        "Template Section",
        section.id,
        `${section.template.nameEn || section.template.nameAr} Section`,
        `/pages/templates/${section.templateId}`
      );
    }
  }
  for (const block of blockDefinitions) {
    if (
      jsonContainsMediaId(block.defaultContentAr, id) ||
      jsonContainsMediaId(block.defaultContentEn, id) ||
      jsonContainsMediaId(block.defaultConfig, id)
    ) {
      add("Block defaults", block.id, block.nameEn || block.nameAr, `/pages/blocks/${block.id}`);
    }
  }

  return { items, totalItems: items.length };
}
