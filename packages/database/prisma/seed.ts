import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import argon2 from "argon2";
import {
  PrismaClient,
  type Language,
  type Page,
  type PageStatus,
  type Prisma
} from "@taskedin/database/client";
import { createMediaStorage } from "@taskedin/media";
import { taskedinBrandDefaults } from "./brand-defaults.js";
import { blockIdentityKey, presentationPreset } from "./composition/legacy-composition-mapping.ts";
import { relatedArticlesDefaults } from "./seed/cms/related-articles.ts";
import {
  importPublicDesignMedia,
  resolvePublicDesignSeedPaths,
  type PublicDesignManifest
} from "./seed/public-design-media.ts";
import { buildExternalLinkSeedData, buildExternalLinkSeedUpdate } from "./seed/external-links.ts";
import { migratePublicFooterContentV2 } from "./seed/public-footer-refinement-migration.ts";
import {
  buildEarlierPublicFooterNavigationGroups,
  buildLegacyPublicFooterNavigationGroups,
  buildPreviousPublicFooterNavigationGroups,
  buildPublicFooterNavigationGroups,
  publicFooterNavigationLabels
} from "./seed/public-footer-navigation.ts";
import { buildPublicAboutSeed, publicAboutSeo } from "./seed/public-about.ts";
import { isLegacyAboutPlaceholderComposition } from "./seed/about-page-migration.ts";
import {
  migratePublicAboutExperience,
  type PublicAboutExperienceWidgetState
} from "./seed/public-about-experience-migration.ts";
import { migrateShowcaseSliderV2 } from "./seed/showcase-slider-migration.ts";
import { migrateUseCasesSectionV1 } from "./seed/use-cases-section-migration.ts";
import {
  migrateUseCasesFullBleedV2,
  migrateUseCasesMotionCarouselV1
} from "./seed/use-cases-motion-carousel-migration.ts";
import {
  migratePublicHomeBatch1V1,
  type PublicHomeBatch1WidgetState
} from "./seed/public-home-batch-1-migration.ts";
import { migratePublicHomeVisibilityRefinementV1 } from "./seed/public-home-visibility-refinement-migration.ts";
import {
  legacyLeadersMediaStorageKey,
  migratePublicHomeLeadersRefinementV1
} from "./seed/public-home-leaders-refinement-migration.ts";
import { migratePublicHomeFeaturesV2TerminalV1 } from "./seed/public-home-features-v2-terminal-migration.ts";
import { migratePublicHomeFeatureMediaV1 } from "./seed/public-home-feature-media-migration.ts";
import { migratePublicHomeSolutionTabsV2 } from "./seed/public-home-solution-tabs-v2-migration.ts";
import { migratePublicHomeLogoMarqueeV2 } from "./seed/public-home-logo-marquee-migration.ts";
import { migratePublicHomeTestimonialsV1 } from "./seed/public-home-testimonials-migration.ts";
import { migratePublicHomeBlogListingV1 } from "./seed/public-home-blog-listing-migration.ts";
import {
  migratePublicHomeDownloadCtaV2,
  migratePublicHomeDownloadCtaV3
} from "./seed/public-home-download-cta-migration.ts";
import {
  legacyPublicHomeRefinementStorageKeys,
  migratePublicHomeRefinementV2
} from "./seed/public-home-refinement-migration.ts";
import {
  legacyPublicHomeUseCaseBannerStorageKeys,
  migratePublicHomeUseCaseBannersV4
} from "./seed/public-home-use-case-banner-migration.ts";
import { migratePlatformCapabilitiesV2 } from "./seed/platform-capabilities-v2-migration.ts";
import {
  buildPublicHomeCollectionSeed,
  buildPublicHomeSeed,
  publicHomeBlogPages,
  publicHomeCollectionPages,
  publicHomeHeaderConfig,
  publicHomeTheme,
  upgradePublicHeaderDefaults
} from "./seed/public-home.ts";
import {
  upgradeCollectionCtaLabels,
  upgradePublicCtaWidget,
  type PublicCtaSeedObject,
  type PublicCtaWidgetState
} from "./seed/public-cta-admin-coverage-migration.ts";
import {
  buildPublicFeaturesIndexSeed,
  isLegacyFeaturesIndexComposition,
  publicFeatureCtaLabels,
  publicFeatureCategorySeeds,
  publicFeaturesSeo,
  type PublicFeatureCategoryKey
} from "./seed/public-features.ts";
import {
  buildPublicFeatureDetailWidgets,
  publicFeatureDetailSeeds,
  publicFeatureDetailWidgetKeys
} from "./seed/public-feature-details.ts";
import {
  planPublicFeatureCatalogueMigration,
  publicFeatureCatalogueV1MigrationKey
} from "./seed/public-feature-catalogue-migration.ts";
import { publicFeatureRedirectSeeds } from "./seed/public-feature-redirects.ts";
import {
  buildPublicFeatureNavigationSeeds,
  buildPublicFeaturesNavigationMetadata,
  retiredPublicFeatureNavigationLabels
} from "./seed/public-feature-navigation.ts";
import { migratePublicHomeFeatureLinksV1 } from "./seed/public-home-feature-links-migration.ts";
import {
  buildPublicPricingSeed,
  isLegacyPricingComposition,
  legacyPricingFaqSeeds,
  pricingComparisonSeeds,
  pricingFaqSeeds,
  pricingModuleSeeds,
  pricingPlanSeeds,
  publicPricingSeo
} from "./seed/public-pricing.ts";
import { migratePublicPricingContentV2 } from "./seed/public-pricing-content-migration.ts";
import {
  buildPublicBlogsIndexSeed,
  isLegacyBlogsIndexComposition,
  publicBlogAdditionalPageSeeds,
  publicBlogCategorySeeds,
  publicBlogCtaLabels,
  publicBlogTagSeeds,
  publicBlogsSeo,
  type PublicBlogCategoryKey,
  type PublicBlogTagKey
} from "./seed/public-blogs.ts";
import {
  buildPublicOnboardingSeed,
  isLegacyOnboardingComposition,
  publicOnboardingCategorySeeds,
  publicOnboardingCtaLabels,
  publicOnboardingSeo,
  publicOnboardingTutorialSeeds,
  type PublicOnboardingCategoryKey
} from "./seed/public-onboarding.ts";
import {
  buildPublicFaqsSeed,
  isLegacyFaqsComposition,
  publicFaqCategorySeeds,
  publicFaqItemSeeds,
  publicFaqsSeo,
  type PublicFaqCategoryKey
} from "./seed/public-faqs.ts";
import {
  buildPublicContactSeed,
  isLegacyContactComposition,
  publicContactSeo
} from "./seed/public-contact.ts";
import {
  buildPublicPolicySeed,
  isUntouchedLegacyPolicyComposition,
  publicPolicyPageSeeds,
  publicPolicySeoByPageKey,
  type PublicPolicyPageKey
} from "./seed/public-policy.ts";
import {
  initialBlockSeedSources,
  loadBlockSeedSources,
  syncBlockCatalog,
  syncCompositionLineage,
  syncTemplateCatalog
} from "./seed/cms/composition-seed.ts";
import { articleParagraph, siteSummary } from "./seed/editorial-copy.ts";
import { syncPermissionsAndRoles } from "./seed/cms/permissions.ts";
import {
  syncRendererCatalog,
  syncTemplateMetadata,
  type RendererKey
} from "./seed/cms/templates.ts";

const prisma = new PrismaClient();
const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const mediaStorage = createMediaStorage({ repositoryRoot });
let seedBlockDefinitionIds = new Map<string, string>();

const localNote = "Review the seeded copy before publication.";

const starterPages = [
  {
    titleEn: "Home",
    titleAr: "الرئيسية",
    slugEn: "home",
    slugAr: "home",
    templateKey: "home_template"
  },
  {
    titleEn: "About",
    titleAr: "من نحن",
    slugEn: "about-us",
    slugAr: "about-us",
    templateKey: "about_template",
    seo: publicAboutSeo
  },
  {
    titleEn: "Features",
    titleAr: "المميزات",
    slugEn: "features",
    slugAr: "features",
    templateKey: "features_index_template",
    seo: publicFeaturesSeo
  },
  {
    titleEn: "Pricing",
    titleAr: "الأسعار",
    slugEn: "pricing",
    slugAr: "pricing",
    templateKey: "pricing_template",
    seo: publicPricingSeo
  },
  {
    titleEn: "Blogs",
    titleAr: "المدونة",
    slugEn: "blogs",
    slugAr: "blogs",
    templateKey: "blog_index_template",
    seo: publicBlogsSeo
  },
  {
    titleEn: "Onboarding",
    titleAr: "التعريف بالاستخدام",
    slugEn: "onboarding",
    slugAr: "onboarding",
    templateKey: "onboarding_template",
    seo: publicOnboardingSeo
  },
  {
    titleEn: "FAQs",
    titleAr: "الأسئلة الشائعة",
    slugEn: "faqs",
    slugAr: "faqs",
    templateKey: "faq_template",
    seo: publicFaqsSeo
  },
  {
    titleEn: "Contact",
    titleAr: "تواصل معنا",
    slugEn: "contact-us",
    slugAr: "contact-us",
    templateKey: "contact_template",
    seo: publicContactSeo
  },
  {
    titleEn: "Page Not Found",
    titleAr: "الصفحة غير موجودة",
    slugEn: "page-not-found",
    slugAr: "page-not-found",
    templateKey: "not_found_template",
    indexable: false
  },
  {
    titleEn: "Privacy Policy",
    titleAr: "سياسة الخصوصية",
    slugEn: "privacy-policy",
    slugAr: "privacy-policy",
    templateKey: "policy_template",
    seo: publicPolicySeoByPageKey["privacy-policy"]
  },
  {
    titleEn: "Terms & Conditions",
    titleAr: "الشروط والأحكام",
    slugEn: "terms-and-conditions",
    slugAr: "terms-and-conditions",
    templateKey: "policy_template",
    seo: publicPolicySeoByPageKey["terms-and-conditions"]
  },
  {
    titleEn: "Returns Policy",
    titleAr: "سياسة الاسترجاع",
    slugEn: "returns-policy",
    slugAr: "returns-policy",
    templateKey: "policy_template",
    seo: publicPolicySeoByPageKey["returns-policy"]
  },
  {
    titleEn: "Delivery Policy",
    titleAr: "سياسة التوصيل",
    slugEn: "delivery-policy",
    slugAr: "delivery-policy",
    templateKey: "policy_template",
    seo: publicPolicySeoByPageKey["delivery-policy"]
  }
] satisfies Array<{
  titleEn: string;
  titleAr: string;
  slugEn: string;
  slugAr: string;
  templateKey: string;
  indexable?: boolean;
  seo?: {
    metaTitleAr: string;
    metaTitleEn: string;
    metaDescriptionAr: string;
    metaDescriptionEn: string;
  };
}>;

const childPages = [...publicHomeCollectionPages, ...publicBlogAdditionalPageSeeds].map((page) => ({
  parentSlugEn: page.parentSlugEn,
  titleEn: page.titleEn,
  titleAr: page.titleAr,
  slugEn: page.slugEn,
  slugAr: page.slugAr,
  templateKey: page.templateKey
})) satisfies Array<{
  parentSlugEn: string;
  titleEn: string;
  titleAr: string;
  slugEn: string;
  slugAr: string;
  templateKey: string;
}>;

async function seedSettings(): Promise<void> {
  const defaultLanguage = process.env.DEFAULT_LANGUAGE === "en" ? "EN" : "AR";

  await prisma.siteSettings.upsert({
    where: { singletonKey: "site" },
    update: {},
    create: {
      singletonKey: "site",
      defaultLanguage: defaultLanguage as Language,
      siteUrl: "http://localhost:3000",
      adminUrl: "http://localhost:3001",
      apiUrl: "http://localhost:4000/api/v1",
      robotsTxt: "User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api\n",
      settingsJson: {
        localPlaceholder: true,
        note: localNote
      }
    }
  });

  const localContactDisplayValues = {
    email: "hello@taskedin.com",
    phone: "+1 (800) TASKEDIN"
  };
  const localBrandSeedData = {
    ...taskedinBrandDefaults,
    brandShortDescriptionAr: siteSummary.ar,
    brandShortDescriptionEn: siteSummary.en,
    gradientValues: publicHomeTheme.gradients,
    fontFamilySettings: publicHomeTheme.fontRoles,
    buttonRadius: "12px",
    uiRadiusToken: "24px",
    contactDisplayValues: localContactDisplayValues,
    footerDescriptionAr: siteSummary.ar,
    footerDescriptionEn: siteSummary.en,
    brandAssetAltTextAr: "شعار تاسكدين",
    brandAssetAltTextEn: "Taskedin logo",
    themeConfig: publicHomeTheme,
    headerConfig: publicHomeHeaderConfig
  };

  const branding = await prisma.brandingSettings.upsert({
    where: { singletonKey: "brand" },
    update: {},
    create: {
      singletonKey: "brand",
      ...localBrandSeedData,
      brandSlug: "taskedin",
      defaultSeoTitlePattern: "Taskedin - %s",
      defaultSeoDescription: defaultLanguage === "AR" ? siteSummary.ar : siteSummary.en
    }
  });

  const upgradedHeaderConfig = upgradePublicHeaderDefaults(branding.headerConfig);
  if (upgradedHeaderConfig) {
    await prisma.brandingSettings.update({
      where: { singletonKey: "brand" },
      data: { headerConfig: upgradedHeaderConfig }
    });
  }
}

async function seedExternalLinks(): Promise<void> {
  const links = buildExternalLinkSeedData();

  for (const link of links) {
    const existing = await prisma.externalLink.findUnique({ where: { key: link.key } });
    await prisma.externalLink.upsert({
      where: { key: link.key },
      update: buildExternalLinkSeedUpdate(existing, link),
      create: {
        ...link
      }
    });
  }
}

async function seedPublicDesignMedia(): Promise<Record<string, string>> {
  const paths = resolvePublicDesignSeedPaths({ repositoryRoot });
  const manifest = JSON.parse(await readFile(paths.manifestPath, "utf8")) as PublicDesignManifest;

  return importPublicDesignMedia({
    designRoot: paths.designRoot,
    storage: mediaStorage,
    manifest,
    mediaFile: {
      upsert: async ({ where, create, update }) =>
        prisma.mediaFile.upsert({
          where,
          create: create as Prisma.MediaFileUncheckedCreateInput,
          update: update as Prisma.MediaFileUncheckedUpdateInput
        })
    }
  });
}

async function seedPublicPresentationSettings(
  publicDesignMediaIds: Record<string, string>
): Promise<void> {
  const settings = await prisma.brandingSettings.findUniqueOrThrow({
    where: { singletonKey: "brand" }
  });
  await prisma.brandingSettings.update({
    where: { singletonKey: "brand" },
    data: {
      ...(settings.primaryLogoMediaId
        ? {}
        : { primaryLogoMediaId: publicDesignMediaIds["brand-primary-logo"] }),
      ...(settings.secondaryLogoMediaId
        ? {}
        : { secondaryLogoMediaId: publicDesignMediaIds["brand-logo-mark"] }),
      ...(settings.lightLogoMediaId
        ? {}
        : { lightLogoMediaId: publicDesignMediaIds["brand-header-logo"] }),
      ...(settings.faviconMediaId ? {} : { faviconMediaId: publicDesignMediaIds["brand-favicon"] }),
      ...(settings.appIconMediaId ? {} : { appIconMediaId: publicDesignMediaIds["brand-favicon"] }),
      ...(settings.defaultOgImageMediaId
        ? {}
        : { defaultOgImageMediaId: publicDesignMediaIds["home-blog-cover-1"] })
    }
  });
}

async function seedStarterPages(): Promise<Map<string, Page>> {
  const pages = new Map<string, Page>();
  const starterPagePublication =
    process.env.SEED_PUBLISH_STARTER_PAGES === "false"
      ? null
      : { publishedAt: new Date(), status: "PUBLISHED" as const };

  for (const starterPage of starterPages) {
    const page = await upsertPage({
      ...starterPage,
      parentId: null,
      ordering: starterPages.findIndex((candidate) => candidate.slugEn === starterPage.slugEn),
      starterPagePublication
    });
    pages.set(starterPage.slugEn, page);
  }

  for (const childPage of childPages) {
    const parent = pages.get(childPage.parentSlugEn);
    if (!parent) {
      throw new Error(`Parent page ${childPage.parentSlugEn} was not seeded.`);
    }
    const page = await upsertPage({
      ...childPage,
      parentId: parent.id,
      ordering: childPages.findIndex((candidate) => candidate.slugEn === childPage.slugEn),
      starterPagePublication
    });
    pages.set(`${childPage.parentSlugEn}/${childPage.slugEn}`, page);
  }

  return pages;
}

async function upsertPage(input: {
  titleEn: string;
  titleAr: string;
  slugEn: string;
  slugAr: string;
  templateKey: string;
  parentId: string | null;
  ordering: number;
  starterPagePublication: { publishedAt: Date; status: "PUBLISHED" } | null;
  indexable?: boolean;
  seo?: {
    metaTitleAr: string;
    metaTitleEn: string;
    metaDescriptionAr: string;
    metaDescriptionEn: string;
  };
}) {
  const template = await prisma.template.findUniqueOrThrow({
    where: { key: input.templateKey }
  });
  if (template.purpose === null) {
    throw new Error(`Template ${template.key} has no page purpose.`);
  }
  const existingPage = await prisma.page.findFirst({
    where: { parentId: input.parentId, slugEn: input.slugEn }
  });
  const data = {
    titleAr: input.titleAr,
    titleEn: input.titleEn,
    slugAr: input.slugAr,
    slugEn: input.slugEn,
    purpose: template.purpose,
    sourceTemplateId: template.id,
    sourceTemplateRevision: template.revision,
    compositionMode: "TEMPLATE" as const,
    parentId: input.parentId,
    ordering: input.ordering,
    indexable: input.indexable ?? true,
    contentFlags: { localPlaceholder: true, note: localNote },
    seoJson:
      input.seo ??
      ({
        metaTitleAr: input.titleAr,
        metaTitleEn: input.titleEn,
        metaDescriptionAr: siteSummary.ar,
        metaDescriptionEn: siteSummary.en
      } satisfies Prisma.InputJsonObject),
    ogJson: { localPlaceholder: true },
    publishedAt: input.starterPagePublication?.publishedAt,
    status: (input.starterPagePublication?.status ?? "DRAFT") as PageStatus
  };

  if (existingPage) {
    return existingPage;
  }

  return prisma.page.create({ data });
}

async function seedFeatureCategories(): Promise<Map<PublicFeatureCategoryKey, string>> {
  const categoryIds = new Map<PublicFeatureCategoryKey, string>();
  for (const [ordering, category] of publicFeatureCategorySeeds.entries()) {
    const record = await prisma.featureCategory.upsert({
      where: { slugEn: category.slugEn },
      update: {},
      create: {
        nameAr: category.nameAr,
        nameEn: category.nameEn,
        slugAr: category.slugAr,
        slugEn: category.slugEn,
        ordering
      }
    });
    categoryIds.set(category.key, record.id);
  }
  return categoryIds;
}

function featureRedirectLanguage(sourcePath: string): Language | null {
  if (sourcePath.startsWith("/ar/")) return "AR";
  if (sourcePath.startsWith("/en/")) return "EN";
  return null;
}

async function seedPublicFeatureCatalogue(
  pages: Map<string, Page>,
  categoryIds: ReadonlyMap<PublicFeatureCategoryKey, string>,
  publicDesignMediaIds: Readonly<Record<string, string>>
): Promise<void> {
  const featuresParent = pages.get("features");
  if (!featuresParent) throw new Error("Missing Features parent Page.");
  const existingPages = await prisma.page.findMany({
    where: { parentId: featuresParent.id },
    include: {
      widgets: {
        include: { widgetDefinition: { select: { key: true } } },
        orderBy: { ordering: "asc" }
      }
    }
  });
  const migrationPlan = planPublicFeatureCatalogueMigration({
    featuresParentId: featuresParent.id,
    pages: existingPages.map((page) => ({
      createdById: page.createdById,
      id: page.id,
      parentId: page.parentId,
      purpose: page.purpose,
      slugEn: page.slugEn,
      widgets: page.widgets.map((pageWidget) => ({
        config: pageWidget.config,
        key: pageWidget.widgetDefinition.key,
        ordering: pageWidget.ordering
      }))
    }))
  });
  const canonicalSlugs = new Set(publicFeatureDetailSeeds.map((seed) => seed.slugEn));
  const routeCollision = existingPages.find(
    (page) => canonicalSlugs.has(page.slugEn) && page.purpose !== "FEATURE_DETAIL"
  );
  if (routeCollision) {
    throw new Error(
      `Feature catalogue preflight conflict: route ${routeCollision.slugEn} belongs to ${routeCollision.purpose}.`
    );
  }
  if (migrationPlan.conflicts.length > 0) {
    throw new Error(
      `Feature catalogue preflight conflicts: ${JSON.stringify(migrationPlan.conflicts)}`
    );
  }

  const featureRedirectSources = publicFeatureRedirectSeeds.map((seed) => seed.sourcePath);
  const existingRedirects = await prisma.publicRedirect.findMany({
    where: { sourcePath: { in: featureRedirectSources } }
  });
  const adminRedirect = existingRedirects.find((redirect) => redirect.createdById !== null);
  if (adminRedirect) {
    throw new Error(
      `Feature catalogue preflight conflict: redirect ${adminRedirect.sourcePath} is Admin-owned.`
    );
  }

  const template = await prisma.template.findUniqueOrThrow({
    where: { key: "feature_detail_template" }
  });
  const definitions = await prisma.widgetDefinition.findMany({
    where: { key: { in: [...publicFeatureDetailWidgetKeys] } },
    select: { id: true, key: true }
  });
  const definitionIds = new Map(definitions.map((definition) => [definition.key, definition.id]));
  const canonicalPagesBySlug = new Map(
    existingPages
      .filter((page) => page.purpose === "FEATURE_DETAIL" && canonicalSlugs.has(page.slugEn))
      .map((page) => [page.slugEn, page] as const)
  );
  const replaceIds = new Set(migrationPlan.canonicalPageIdsToReplace);
  const markedIds = new Set(migrationPlan.markedPageIdsToSkip);
  const existingRedirectsBySource = new Map(
    existingRedirects.map((redirect) => [redirect.sourcePath, redirect] as const)
  );
  const publishNewPages = process.env.SEED_PUBLISH_STARTER_PAGES !== "false";

  await prisma.$transaction(async (transaction) => {
    if (migrationPlan.retiredPageIdsToRemove.length > 0) {
      await transaction.page.deleteMany({
        where: { id: { in: migrationPlan.retiredPageIdsToRemove } }
      });
    }

    const pageIds = new Map<string, string>();
    const pageIdsToWrite = new Set<string>();
    for (const [ordering, seed] of publicFeatureDetailSeeds.entries()) {
      const existing = canonicalPagesBySlug.get(seed.slugEn);
      if (existing && markedIds.has(existing.id)) {
        pageIds.set(seed.key, existing.id);
        continue;
      }
      if (existing && !replaceIds.has(existing.id)) {
        throw new Error(`Feature catalogue Page ${seed.slugEn} was not cleared by preflight.`);
      }
      if (existing) {
        await transaction.pageWidget.deleteMany({ where: { pageId: existing.id } });
      }
      const pageData = {
        compositionMode: "TEMPLATE" as const,
        indexable: true,
        ordering,
        parentId: featuresParent.id,
        purpose: "FEATURE_DETAIL" as const,
        seoJson: seed.seo as Prisma.InputJsonObject,
        slugAr: seed.slugAr,
        slugEn: seed.slugEn,
        sourceTemplateId: template.id,
        sourceTemplateRevision: template.revision,
        titleAr: seed.titleAr,
        titleEn: seed.titleEn
      };
      const page = existing
        ? await transaction.page.update({ where: { id: existing.id }, data: pageData })
        : await transaction.page.create({
            data: {
              ...pageData,
              contentFlags: { seedMigrations: { [publicFeatureCatalogueV1MigrationKey]: true } },
              ogJson: {},
              publishedAt: publishNewPages ? new Date() : null,
              status: publishNewPages ? "PUBLISHED" : "DRAFT"
            }
          });
      pageIds.set(seed.key, page.id);
      pageIdsToWrite.add(page.id);
    }

    const relatedPageIds = new Map(
      publicFeatureDetailSeeds.map((seed) => {
        const pageId = pageIds.get(seed.key);
        if (!pageId) throw new Error(`Missing canonical Feature Page ${seed.key}.`);
        return [seed.key, pageId] as const;
      })
    );
    for (const seed of publicFeatureDetailSeeds) {
      const pageId = relatedPageIds.get(seed.key);
      const categoryId = categoryIds.get(seed.categoryKey);
      if (!pageId || !categoryId) {
        throw new Error(`Missing Feature Page or category for ${seed.key}.`);
      }
      if (!pageIdsToWrite.has(pageId)) continue;
      await transaction.feature.upsert({
        where: { pageId },
        update: {
          categoryId,
          ctaLabelAr: publicFeatureCtaLabels.ar,
          ctaLabelEn: publicFeatureCtaLabels.en,
          iconKey: seed.iconKey,
          showOnIndex: true,
          summaryAr: seed.summaryAr,
          summaryEn: seed.summaryEn
        },
        create: {
          categoryId,
          ctaLabelAr: publicFeatureCtaLabels.ar,
          ctaLabelEn: publicFeatureCtaLabels.en,
          iconKey: seed.iconKey,
          pageId,
          showOnIndex: true,
          summaryAr: seed.summaryAr,
          summaryEn: seed.summaryEn
        }
      });
      const widgets = buildPublicFeatureDetailWidgets(seed, publicDesignMediaIds, relatedPageIds);
      for (const pageWidget of widgets) {
        const widgetDefinitionId = definitionIds.get(pageWidget.key);
        if (!widgetDefinitionId) {
          throw new Error(`Missing widget definition ${pageWidget.key} for Feature Detail seed.`);
        }
        const config =
          pageWidget.key === "feature_detail_hero"
            ? {
                ...pageWidget.config,
                seedMigrations: { [publicFeatureCatalogueV1MigrationKey]: true }
              }
            : pageWidget.config;
        await transaction.pageWidget.create({
          data: {
            blockDefinitionId: seedBlockDefinitionId("FEATURE_DETAIL", pageWidget.key, config),
            config: config as Prisma.InputJsonObject,
            contentAr: pageWidget.contentAr as Prisma.InputJsonObject,
            contentEn: pageWidget.contentEn as Prisma.InputJsonObject,
            ordering: pageWidget.ordering,
            pageId,
            status: pageWidget.status,
            widgetDefinitionId
          }
        });
      }
    }

    for (const redirect of publicFeatureRedirectSeeds) {
      const data = {
        active: true,
        language: featureRedirectLanguage(redirect.sourcePath),
        statusCode: redirect.statusCode,
        targetPath: redirect.targetPath
      };
      if (existingRedirectsBySource.has(redirect.sourcePath)) {
        await transaction.publicRedirect.updateMany({
          where: { createdById: null, sourcePath: redirect.sourcePath },
          data
        });
      } else {
        await transaction.publicRedirect.create({
          data: { ...data, sourcePath: redirect.sourcePath }
        });
      }
    }
  });

  const canonicalPages = await prisma.page.findMany({
    where: { parentId: featuresParent.id, slugEn: { in: [...canonicalSlugs] } }
  });
  for (const page of canonicalPages) {
    pages.set(`features/${page.slugEn}`, page);
  }
}

async function seedBlogTaxonomy(): Promise<{
  categoryIds: Map<PublicBlogCategoryKey, string>;
  tagIds: Map<PublicBlogTagKey, string>;
}> {
  const categoryIds = new Map<PublicBlogCategoryKey, string>();
  for (const [ordering, category] of publicBlogCategorySeeds.entries()) {
    const record = await prisma.blogCategory.upsert({
      where: { slugEn: category.key },
      update: {},
      create: {
        nameAr: category.nameAr,
        nameEn: category.nameEn,
        slugAr: category.key,
        slugEn: category.key,
        ordering
      }
    });
    categoryIds.set(category.key, record.id);
  }
  const tagIds = new Map<PublicBlogTagKey, string>();
  for (const [ordering, tag] of publicBlogTagSeeds.entries()) {
    const record = await prisma.blogTag.upsert({
      where: { slugEn: tag.key },
      update: {},
      create: {
        nameAr: tag.nameAr,
        nameEn: tag.nameEn,
        slugAr: tag.key,
        slugEn: tag.key,
        ordering
      }
    });
    tagIds.set(tag.key, record.id);
  }
  return { categoryIds, tagIds };
}

async function seedOnboardingCategories(): Promise<Map<PublicOnboardingCategoryKey, string>> {
  const categoryIds = new Map<PublicOnboardingCategoryKey, string>();
  for (const [ordering, category] of publicOnboardingCategorySeeds.entries()) {
    const existing = await prisma.onboardingCategory.findUnique({ where: { key: category.key } });
    const record = existing
      ? existing.nameAr === existing.key && existing.nameEn === existing.key && !existing.isActive
        ? await prisma.onboardingCategory.update({
            where: { id: existing.id },
            data: {
              nameAr: category.nameAr,
              nameEn: category.nameEn,
              ordering,
              isActive: true
            }
          })
        : existing
      : await prisma.onboardingCategory.create({
          data: {
            id: `onboarding-category-${category.key}`,
            key: category.key,
            nameAr: category.nameAr,
            nameEn: category.nameEn,
            ordering,
            isActive: true
          }
        });
    categoryIds.set(category.key, record.id);
  }
  return categoryIds;
}

async function seedPublicOnboardingContent(
  categoryIds: ReadonlyMap<PublicOnboardingCategoryKey, string>
): Promise<void> {
  await prisma.onboardingVideo.updateMany({
    where: {
      titleEn: { in: ["Getting Started Local Placeholder", "Reports Local Placeholder"] },
      videoSourceUrl: null,
      uploadedMediaId: null,
      seoJson: { path: ["localPlaceholder"], equals: true }
    },
    data: { status: "ARCHIVED" }
  });
  const existingFeatured = await prisma.onboardingVideo.findFirst({
    where: { isFeatured: true },
    select: { id: true }
  });
  for (const tutorial of publicOnboardingTutorialSeeds) {
    const categoryId = categoryIds.get(tutorial.categoryKey);
    if (!categoryId) throw new Error(`Missing Onboarding category ${tutorial.categoryKey}.`);
    const existing = await prisma.onboardingVideo.findUnique({ where: { id: tutorial.id } });
    if (existing) {
      const ctaUpgrade = upgradeCollectionCtaLabels(
        {
          ctaLabelAr: existing.ctaLabelAr,
          ctaLabelEn: existing.ctaLabelEn,
          id: existing.id,
          ordering: existing.ordering,
          titleAr: existing.titleAr,
          titleEn: existing.titleEn
        },
        {
          ctaLabelAr: publicOnboardingCtaLabels.ar,
          ctaLabelEn: publicOnboardingCtaLabels.en,
          id: tutorial.id,
          ordering: tutorial.ordering,
          titleAr: tutorial.titleAr,
          titleEn: tutorial.titleEn
        }
      );
      if (ctaUpgrade) {
        await prisma.onboardingVideo.update({ where: { id: existing.id }, data: ctaUpgrade });
      }
      continue;
    }
    await prisma.onboardingVideo.create({
      data: {
        id: tutorial.id,
        categoryId,
        titleAr: tutorial.titleAr,
        titleEn: tutorial.titleEn,
        descriptionAr: tutorial.descriptionAr,
        descriptionEn: tutorial.descriptionEn,
        ctaLabelAr: publicOnboardingCtaLabels.ar,
        ctaLabelEn: publicOnboardingCtaLabels.en,
        isFeatured: tutorial.isFeatured && !existingFeatured,
        ordering: tutorial.ordering,
        status: "PUBLISHED",
        seoJson: { localPlaceholder: true },
        ogJson: { localPlaceholder: true }
      }
    });
  }
}

async function seedFaqCategories(): Promise<Map<PublicFaqCategoryKey, string>> {
  const categoryIds = new Map<PublicFaqCategoryKey, string>();
  for (const [ordering, category] of publicFaqCategorySeeds.entries()) {
    const existing = await prisma.fAQCategory.findUnique({ where: { key: category.key } });
    const record = existing
      ? existing.nameAr === existing.key && existing.nameEn === existing.key && !existing.isActive
        ? await prisma.fAQCategory.update({
            where: { id: existing.id },
            data: {
              nameAr: category.nameAr,
              nameEn: category.nameEn,
              ordering,
              isActive: true
            }
          })
        : existing
      : await prisma.fAQCategory.create({
          data: {
            id: `faq-category-${category.key}`,
            key: category.key,
            nameAr: category.nameAr,
            nameEn: category.nameEn,
            ordering,
            isActive: true
          }
        });
    categoryIds.set(category.key, record.id);
  }
  return categoryIds;
}

async function seedPublicFaqContent(
  pages: ReadonlyMap<string, Page>,
  categoryIds: ReadonlyMap<PublicFaqCategoryKey, string>
): Promise<void> {
  await prisma.fAQItem.updateMany({
    where: { categoryKey: "local-validation" },
    data: { status: "ARCHIVED", showOnHome: false }
  });

  for (const faq of publicFaqItemSeeds) {
    const categoryId = categoryIds.get(faq.categoryKey);
    if (!categoryId) throw new Error(`Missing FAQ category ${faq.categoryKey}.`);
    const relatedPageKey = "relatedPageKey" in faq ? faq.relatedPageKey : undefined;
    const relatedPageId = relatedPageKey ? pages.get(relatedPageKey)?.id : undefined;
    if (relatedPageKey && !relatedPageId) {
      throw new Error(`Missing FAQ related page ${relatedPageKey}.`);
    }
    const relatedExternalLinkKey =
      "relatedExternalLinkKey" in faq ? faq.relatedExternalLinkKey : undefined;
    await prisma.fAQItem.upsert({
      where: { id: faq.id },
      update: {
        categoryId,
        categoryKey: faq.categoryKey
      },
      create: {
        id: faq.id,
        categoryId,
        categoryKey: faq.categoryKey,
        questionAr: faq.questionAr,
        questionEn: faq.questionEn,
        answerAr: faq.answerAr,
        answerEn: faq.answerEn,
        relatedLabelAr: faq.relatedLabelAr,
        relatedLabelEn: faq.relatedLabelEn,
        relatedPageId,
        relatedExternalLinkKey,
        showOnHome: faq.showOnHome,
        ordering: faq.ordering,
        status: "PUBLISHED"
      }
    });
  }
}

function featureIndexWidgets(
  categoryIds: ReadonlyMap<PublicFeatureCategoryKey, string>,
  heroMediaId?: string,
  devicesMediaId?: string
) {
  return buildPublicFeaturesIndexSeed(categoryIds, heroMediaId, devicesMediaId).map((pageWidget) =>
    widget(pageWidget.key, pageWidget.ordering, {
      ar: pageWidget.contentAr as Prisma.InputJsonObject,
      en: pageWidget.contentEn as Prisma.InputJsonObject,
      config: pageWidget.config as Prisma.InputJsonObject
    })
  );
}

function pricingPageWidgets() {
  return buildPublicPricingSeed().map((pageWidget) =>
    widget(pageWidget.key, pageWidget.ordering, {
      ar: pageWidget.contentAr as Prisma.InputJsonObject,
      en: pageWidget.contentEn as Prisma.InputJsonObject,
      config: pageWidget.config as Prisma.InputJsonObject
    })
  );
}

function blogsIndexWidgets() {
  return buildPublicBlogsIndexSeed().map((pageWidget) =>
    widget(pageWidget.key, pageWidget.ordering, {
      ar: pageWidget.contentAr as Prisma.InputJsonObject,
      en: pageWidget.contentEn as Prisma.InputJsonObject,
      config: pageWidget.config as Prisma.InputJsonObject
    })
  );
}

function onboardingPageWidgets() {
  return buildPublicOnboardingSeed().map((pageWidget) =>
    widget(pageWidget.key, pageWidget.ordering, {
      ar: pageWidget.contentAr as Prisma.InputJsonObject,
      en: pageWidget.contentEn as Prisma.InputJsonObject,
      config: pageWidget.config as Prisma.InputJsonObject
    })
  );
}

function faqsPageWidgets(publicDesignMediaIds: Readonly<Record<string, string>>) {
  return buildPublicFaqsSeed(publicDesignMediaIds).map((pageWidget) =>
    widget(pageWidget.key, pageWidget.ordering, {
      ar: pageWidget.contentAr as Prisma.InputJsonObject,
      en: pageWidget.contentEn as Prisma.InputJsonObject,
      config: pageWidget.config as Prisma.InputJsonObject
    })
  );
}

function contactPageWidgets(publicDesignMediaIds: Readonly<Record<string, string>>) {
  return buildPublicContactSeed(publicDesignMediaIds).map((pageWidget) =>
    widget(pageWidget.key, pageWidget.ordering, {
      ar: pageWidget.contentAr as Prisma.InputJsonObject,
      en: pageWidget.contentEn as Prisma.InputJsonObject,
      config: pageWidget.config as Prisma.InputJsonObject
    })
  );
}

function policyPageWidgets(pageKey: PublicPolicyPageKey) {
  return buildPublicPolicySeed(pageKey).map((pageWidget) =>
    widget(pageWidget.key, pageWidget.ordering, {
      ar: pageWidget.contentAr as Prisma.InputJsonObject,
      en: pageWidget.contentEn as Prisma.InputJsonObject,
      config: pageWidget.config as Prisma.InputJsonObject
    })
  );
}

async function migratePolicyPageWidgets(
  policyPage: Page | undefined,
  pageKey: PublicPolicyPageKey
): Promise<void> {
  if (!policyPage) return;
  const existing = await prisma.pageWidget.findMany({
    where: { pageId: policyPage.id },
    include: { widgetDefinition: { select: { key: true } } },
    orderBy: { ordering: "asc" }
  });
  if (
    !isUntouchedLegacyPolicyComposition({
      pageStatus: policyPage.status,
      titleAr: policyPage.titleAr,
      titleEn: policyPage.titleEn,
      widgets: existing.map((pageWidget) => ({
        key: pageWidget.widgetDefinition.key,
        ordering: pageWidget.ordering,
        status: pageWidget.status,
        contentAr: pageWidget.contentAr,
        contentEn: pageWidget.contentEn,
        config: pageWidget.config
      }))
    })
  ) {
    return;
  }

  const replacements = policyPageWidgets(pageKey);
  const definitions = await prisma.widgetDefinition.findMany({
    where: { key: { in: replacements.map((replacement) => replacement.key) } },
    select: { id: true, key: true }
  });
  const definitionIds = new Map(definitions.map((definition) => [definition.key, definition.id]));
  const creates = replacements.map((replacement) => {
    const widgetDefinitionId = definitionIds.get(replacement.key);
    if (!widgetDefinitionId) {
      throw new Error(`Missing widget definition ${replacement.key} for Policy seed.`);
    }
    return prisma.pageWidget.create({
      data: {
        pageId: policyPage.id,
        widgetDefinitionId,
        blockDefinitionId: seedBlockDefinitionId(
          policyPage.purpose,
          replacement.key,
          replacement.config
        ),
        contentAr: replacement.contentAr,
        contentEn: replacement.contentEn,
        config: replacement.config,
        ordering: replacement.ordering,
        status: "ACTIVE"
      }
    });
  });

  await prisma.$transaction([
    prisma.pageWidget.deleteMany({ where: { pageId: policyPage.id } }),
    prisma.page.update({
      where: { id: policyPage.id },
      data: { seoJson: publicPolicySeoByPageKey[pageKey] }
    }),
    ...creates
  ]);
}

async function migrateContactPageWidgets(
  contactPage: Page | undefined,
  publicDesignMediaIds: Readonly<Record<string, string>>
): Promise<void> {
  if (!contactPage) return;
  const existing = await prisma.pageWidget.findMany({
    where: { pageId: contactPage.id },
    include: { widgetDefinition: { select: { key: true } } },
    orderBy: { ordering: "asc" }
  });
  if (
    !isLegacyContactComposition(
      existing.map((pageWidget) => ({
        key: pageWidget.widgetDefinition.key,
        config: pageWidget.config
      }))
    )
  ) {
    return;
  }
  const replacements = contactPageWidgets(publicDesignMediaIds);
  const definitions = await prisma.widgetDefinition.findMany({
    where: { key: { in: replacements.map((replacement) => replacement.key) } },
    select: { id: true, key: true }
  });
  const definitionIds = new Map(definitions.map((definition) => [definition.key, definition.id]));
  const creates = replacements.map((replacement) => {
    const widgetDefinitionId = definitionIds.get(replacement.key);
    if (!widgetDefinitionId) {
      throw new Error(`Missing widget definition ${replacement.key} for Contact seed.`);
    }
    return prisma.pageWidget.create({
      data: {
        pageId: contactPage.id,
        widgetDefinitionId,
        blockDefinitionId: seedBlockDefinitionId(
          contactPage.purpose,
          replacement.key,
          replacement.config
        ),
        contentAr: replacement.contentAr,
        contentEn: replacement.contentEn,
        config: replacement.config,
        ordering: replacement.ordering,
        status: "ACTIVE"
      }
    });
  });
  await prisma.$transaction([
    prisma.pageWidget.deleteMany({ where: { pageId: contactPage.id } }),
    prisma.page.update({ where: { id: contactPage.id }, data: { seoJson: publicContactSeo } }),
    ...creates
  ]);
}

async function migrateFaqsPageWidgets(
  faqsPage: Page | undefined,
  publicDesignMediaIds: Readonly<Record<string, string>>
): Promise<void> {
  if (!faqsPage) return;
  const existing = await prisma.pageWidget.findMany({
    where: { pageId: faqsPage.id },
    include: { widgetDefinition: { select: { key: true } } },
    orderBy: { ordering: "asc" }
  });
  if (
    !isLegacyFaqsComposition(
      existing.map((pageWidget) => ({
        key: pageWidget.widgetDefinition.key,
        config: pageWidget.config
      }))
    )
  ) {
    return;
  }
  const replacements = faqsPageWidgets(publicDesignMediaIds);
  const definitions = await prisma.widgetDefinition.findMany({
    where: { key: { in: replacements.map((replacement) => replacement.key) } },
    select: { id: true, key: true }
  });
  const definitionIds = new Map(definitions.map((definition) => [definition.key, definition.id]));
  const creates = replacements.map((replacement) => {
    const widgetDefinitionId = definitionIds.get(replacement.key);
    if (!widgetDefinitionId) {
      throw new Error(`Missing widget definition ${replacement.key} for FAQ seed.`);
    }
    return prisma.pageWidget.create({
      data: {
        pageId: faqsPage.id,
        widgetDefinitionId,
        blockDefinitionId: seedBlockDefinitionId(
          faqsPage.purpose,
          replacement.key,
          replacement.config
        ),
        contentAr: replacement.contentAr,
        contentEn: replacement.contentEn,
        config: replacement.config,
        ordering: replacement.ordering,
        status: "ACTIVE"
      }
    });
  });
  await prisma.$transaction([
    prisma.pageWidget.deleteMany({ where: { pageId: faqsPage.id } }),
    prisma.page.update({ where: { id: faqsPage.id }, data: { seoJson: publicFaqsSeo } }),
    ...creates
  ]);
}

async function migrateOnboardingPageWidgets(onboardingPage: Page | undefined): Promise<void> {
  if (!onboardingPage) return;
  const existing = await prisma.pageWidget.findMany({
    where: { pageId: onboardingPage.id },
    include: { widgetDefinition: { select: { key: true } } },
    orderBy: { ordering: "asc" }
  });
  if (
    !isLegacyOnboardingComposition(
      existing.map((pageWidget) => ({
        key: pageWidget.widgetDefinition.key,
        config: pageWidget.config
      }))
    )
  ) {
    return;
  }
  const replacements = onboardingPageWidgets();
  const definitions = await prisma.widgetDefinition.findMany({
    where: { key: { in: replacements.map((replacement) => replacement.key) } },
    select: { id: true, key: true }
  });
  const definitionIds = new Map(definitions.map((definition) => [definition.key, definition.id]));
  const creates = replacements.map((replacement) => {
    const widgetDefinitionId = definitionIds.get(replacement.key);
    if (!widgetDefinitionId) {
      throw new Error(`Missing widget definition ${replacement.key} for Onboarding seed.`);
    }
    return prisma.pageWidget.create({
      data: {
        pageId: onboardingPage.id,
        widgetDefinitionId,
        blockDefinitionId: seedBlockDefinitionId(
          onboardingPage.purpose,
          replacement.key,
          replacement.config
        ),
        contentAr: replacement.contentAr,
        contentEn: replacement.contentEn,
        config: replacement.config,
        ordering: replacement.ordering,
        status: "ACTIVE"
      }
    });
  });
  await prisma.$transaction([
    prisma.pageWidget.deleteMany({ where: { pageId: onboardingPage.id } }),
    prisma.page.update({
      where: { id: onboardingPage.id },
      data: { seoJson: publicOnboardingSeo }
    }),
    ...creates
  ]);
}

async function migrateBlogsIndexWidgets(blogsPage: Page | undefined): Promise<void> {
  if (!blogsPage) return;
  const existing = await prisma.pageWidget.findMany({
    where: { pageId: blogsPage.id },
    include: { widgetDefinition: { select: { key: true } } },
    orderBy: { ordering: "asc" }
  });
  if (
    !isLegacyBlogsIndexComposition(
      existing.map((pageWidget) => ({
        key: pageWidget.widgetDefinition.key,
        config: pageWidget.config
      }))
    )
  ) {
    return;
  }
  const replacements = blogsIndexWidgets();
  const definitions = await prisma.widgetDefinition.findMany({
    where: { key: { in: replacements.map((replacement) => replacement.key) } },
    select: { id: true, key: true }
  });
  const definitionIds = new Map(definitions.map((definition) => [definition.key, definition.id]));
  const creates = replacements.map((replacement) => {
    const widgetDefinitionId = definitionIds.get(replacement.key);
    if (!widgetDefinitionId)
      throw new Error(`Missing widget definition ${replacement.key} for Blogs seed.`);
    return prisma.pageWidget.create({
      data: {
        pageId: blogsPage.id,
        widgetDefinitionId,
        blockDefinitionId: seedBlockDefinitionId(
          blogsPage.purpose,
          replacement.key,
          replacement.config
        ),
        contentAr: replacement.contentAr,
        contentEn: replacement.contentEn,
        config: replacement.config,
        ordering: replacement.ordering,
        status: "ACTIVE"
      }
    });
  });
  await prisma.$transaction([
    prisma.pageWidget.deleteMany({ where: { pageId: blogsPage.id } }),
    prisma.page.update({ where: { id: blogsPage.id }, data: { seoJson: publicBlogsSeo } }),
    ...creates
  ]);
}

async function migratePricingPageWidgets(pricingPage: Page | undefined): Promise<void> {
  if (!pricingPage) return;
  if (isUntouchedLegacyPricingSeo(pricingPage.seoJson)) {
    await prisma.page.update({
      where: { id: pricingPage.id },
      data: { seoJson: publicPricingSeo }
    });
  }
  const existing = await prisma.pageWidget.findMany({
    where: { pageId: pricingPage.id },
    include: { widgetDefinition: { select: { key: true } } },
    orderBy: { ordering: "asc" }
  });
  const isLegacy = isLegacyPricingComposition(
    existing.map((pageWidget) => ({
      key: pageWidget.widgetDefinition.key,
      config: pageWidget.config
    }))
  );
  if (isLegacy) {
    const replacements = pricingPageWidgets();
    const definitions = await prisma.widgetDefinition.findMany({
      where: { key: { in: replacements.map((replacement) => replacement.key) } },
      select: { id: true, key: true }
    });
    const definitionIds = new Map(definitions.map((definition) => [definition.key, definition.id]));
    const creates = replacements.map((replacement) => {
      const widgetDefinitionId = definitionIds.get(replacement.key);
      if (!widgetDefinitionId) {
        throw new Error(`Missing widget definition ${replacement.key} for Pricing seed.`);
      }
      return prisma.pageWidget.create({
        data: {
          pageId: pricingPage.id,
          widgetDefinitionId,
          blockDefinitionId: seedBlockDefinitionId(
            pricingPage.purpose,
            replacement.key,
            replacement.config
          ),
          contentAr: replacement.contentAr,
          contentEn: replacement.contentEn,
          config: replacement.config,
          ordering: replacement.ordering,
          status: "ACTIVE"
        }
      });
    });
    await prisma.$transaction([
      prisma.pageWidget.deleteMany({ where: { pageId: pricingPage.id } }),
      ...creates
    ]);
    return;
  }

  const desiredByBlockKey = publicPricingDesiredStates();
  for (const current of existing) {
    const blockKey = blockIdentityKey({
      purpose: "PRICING",
      rendererKey: current.widgetDefinition.key,
      preset: presentationPreset(current.config)
    });
    const desired = desiredByBlockKey.get(blockKey);
    if (!desired) continue;
    const migrated = migratePublicPricingContentV2(
      "PRICING",
      {
        key: current.widgetDefinition.key,
        config: (current.config ?? {}) as PublicHomeBatch1WidgetState["config"],
        contentAr: current.contentAr as PublicHomeBatch1WidgetState["contentAr"],
        contentEn: current.contentEn as PublicHomeBatch1WidgetState["contentEn"]
      },
      desired
    );
    if (!migrated.changed) continue;
    await prisma.pageWidget.update({
      where: { id: current.id },
      data: {
        config: migrated.config as Prisma.InputJsonObject,
        contentAr: migrated.contentAr as Prisma.InputJsonObject,
        contentEn: migrated.contentEn as Prisma.InputJsonObject
      }
    });
  }
}

async function migrateFeaturesIndexWidgets(
  featuresPage: Page | undefined,
  categoryIds: ReadonlyMap<PublicFeatureCategoryKey, string>,
  heroMediaId?: string,
  devicesMediaId?: string
): Promise<void> {
  if (!featuresPage) return;
  const existing = await prisma.pageWidget.findMany({
    where: { pageId: featuresPage.id },
    include: { widgetDefinition: { select: { key: true } } },
    orderBy: { ordering: "asc" }
  });
  if (
    !isLegacyFeaturesIndexComposition(
      existing.map((pageWidget) => ({
        key: pageWidget.widgetDefinition.key,
        config: pageWidget.config
      }))
    )
  ) {
    return;
  }
  const replacements = featureIndexWidgets(categoryIds, heroMediaId, devicesMediaId);
  const definitions = await prisma.widgetDefinition.findMany({
    where: { key: { in: replacements.map((replacement) => replacement.key) } },
    select: { id: true, key: true }
  });
  const definitionIds = new Map(definitions.map((definition) => [definition.key, definition.id]));
  const creates = replacements.map((replacement) => {
    const widgetDefinitionId = definitionIds.get(replacement.key);
    if (!widgetDefinitionId) {
      throw new Error(`Missing widget definition ${replacement.key} for Features index seed.`);
    }
    return prisma.pageWidget.create({
      data: {
        pageId: featuresPage.id,
        widgetDefinitionId,
        blockDefinitionId: seedBlockDefinitionId(
          featuresPage.purpose,
          replacement.key,
          replacement.config
        ),
        contentAr: replacement.contentAr,
        contentEn: replacement.contentEn,
        config: replacement.config,
        ordering: replacement.ordering,
        status: "ACTIVE"
      }
    });
  });
  await prisma.$transaction([
    prisma.pageWidget.deleteMany({ where: { pageId: featuresPage.id } }),
    prisma.page.update({
      where: { id: featuresPage.id },
      data: { seoJson: publicFeaturesSeo }
    }),
    ...creates
  ]);
}

async function migratePublicHomeBatch1Widgets(
  homePage: Page | undefined,
  publicDesignMediaIds: Record<string, string>
): Promise<void> {
  if (!homePage) return;
  const desiredPricing = publicPricingDesiredStates(publicDesignMediaIds).get(
    blockIdentityKey({ purpose: "HOME", rendererKey: "pricing_teaser", preset: "default" })
  );
  const widgets = await prisma.pageWidget.findMany({
    where: { pageId: homePage.id },
    include: { widgetDefinition: { select: { key: true } } }
  });
  const previousLeadersMedia = await prisma.mediaFile.findUnique({
    where: { storageKey: legacyLeadersMediaStorageKey },
    select: { id: true }
  });
  const legacyRefinementMediaIds = new Set(
    (
      await prisma.mediaFile.findMany({
        where: { storageKey: { in: [...legacyPublicHomeRefinementStorageKeys] } },
        select: { id: true }
      })
    ).map(({ id }) => id)
  );
  const legacyUseCaseBannerMediaIds = new Set(
    (
      await prisma.mediaFile.findMany({
        where: { storageKey: { in: [...legacyPublicHomeUseCaseBannerStorageKeys] } },
        select: { id: true }
      })
    ).map(({ id }) => id)
  );

  for (const current of widgets) {
    const batch1 = migratePublicHomeBatch1V1(
      {
        config: current.config as unknown as PublicHomeBatch1WidgetState["config"],
        contentAr: current.contentAr as unknown as PublicHomeBatch1WidgetState["contentAr"],
        contentEn: current.contentEn as unknown as PublicHomeBatch1WidgetState["contentEn"],
        key: current.widgetDefinition.key
      },
      publicDesignMediaIds
    );
    const visibility = migratePublicHomeVisibilityRefinementV1(batch1);
    const leaders = migratePublicHomeLeadersRefinementV1(
      visibility,
      publicDesignMediaIds["home-decision-makers"] ?? "",
      previousLeadersMedia?.id ?? ""
    );
    const platformCapabilities = migratePlatformCapabilitiesV2(
      leaders,
      publicDesignMediaIds["home-platform-capabilities"] ?? ""
    );
    const featureMedia = migratePublicHomeFeatureMediaV1(
      platformCapabilities,
      publicDesignMediaIds
    );
    const refinement = migratePublicHomeRefinementV2(
      featureMedia,
      publicDesignMediaIds,
      legacyRefinementMediaIds
    );
    const useCaseBanners = migratePublicHomeUseCaseBannersV4(
      refinement,
      publicDesignMediaIds,
      legacyUseCaseBannerMediaIds
    );
    const solutionTabs = migratePublicHomeSolutionTabsV2(useCaseBanners, publicDesignMediaIds);
    const logoMarquee = migratePublicHomeLogoMarqueeV2(solutionTabs);
    const testimonials = migratePublicHomeTestimonialsV1(logoMarquee);
    const downloadCtaV2 = migratePublicHomeDownloadCtaV2(testimonials, {
      devicesMediaId: publicDesignMediaIds["home-store-download-devices"] ?? ""
    });
    const downloadCta = migratePublicHomeDownloadCtaV3(downloadCtaV2);
    const pricingContent = desiredPricing
      ? migratePublicPricingContentV2("HOME", downloadCta, desiredPricing)
      : { ...downloadCta, changed: false };
    if (
      !batch1.changed &&
      !visibility.changed &&
      !leaders.changed &&
      !platformCapabilities.changed &&
      !featureMedia.changed &&
      !refinement.changed &&
      !useCaseBanners.changed &&
      !solutionTabs.changed &&
      !logoMarquee.changed &&
      !testimonials.changed &&
      !downloadCtaV2.changed &&
      !downloadCta.changed &&
      !pricingContent.changed
    ) {
      continue;
    }
    await prisma.pageWidget.update({
      where: { id: current.id },
      data: {
        config: pricingContent.config as Prisma.InputJsonObject,
        contentAr: pricingContent.contentAr as Prisma.InputJsonObject,
        contentEn: pricingContent.contentEn as Prisma.InputJsonObject
      }
    });
  }
}

async function migratePublicHomeRefinementBlockDefaults(
  publicDesignMediaIds: Record<string, string>
): Promise<void> {
  const targets = [
    ["app_store_links", "mobileShowcase"],
    ["app_store_links", "storeDownload"],
    ["cards_grid", "showcaseSlider"],
    ["cards_grid", "featuresWheelV2"],
    ["cards_grid", "solutionTabs"],
    ["cards_grid", "testimonialCarousel"],
    ["logo_grid", "integrationsOrbit"],
    ["logo_grid", "default"],
    ["benefits", "mediaSplit"],
    ["feature_listing", "useCasesSlider"],
    ["cta_banner", "default"]
  ] as const;
  const targetByKey = new Map(
    targets.map(([rendererKey, preset]) => [
      blockIdentityKey({ purpose: "HOME", rendererKey, preset }),
      rendererKey
    ])
  );
  const blocks = await prisma.blockDefinition.findMany({
    where: { key: { in: [...targetByKey.keys()] } },
    select: {
      defaultConfig: true,
      defaultContentAr: true,
      defaultContentEn: true,
      id: true,
      key: true
    }
  });
  const legacyMediaIds = new Set(
    (
      await prisma.mediaFile.findMany({
        where: { storageKey: { in: [...legacyPublicHomeRefinementStorageKeys] } },
        select: { id: true }
      })
    ).map(({ id }) => id)
  );
  const legacyUseCaseBannerMediaIds = new Set(
    (
      await prisma.mediaFile.findMany({
        where: { storageKey: { in: [...legacyPublicHomeUseCaseBannerStorageKeys] } },
        select: { id: true }
      })
    ).map(({ id }) => id)
  );

  for (const block of blocks) {
    const rendererKey = targetByKey.get(block.key);
    if (!rendererKey) continue;
    const refinement = migratePublicHomeRefinementV2(
      {
        config: (block.defaultConfig ?? {}) as PublicHomeBatch1WidgetState["config"],
        contentAr: block.defaultContentAr as PublicHomeBatch1WidgetState["contentAr"],
        contentEn: block.defaultContentEn as PublicHomeBatch1WidgetState["contentEn"],
        key: rendererKey
      },
      publicDesignMediaIds,
      legacyMediaIds
    );
    const useCaseBanners = migratePublicHomeUseCaseBannersV4(
      refinement,
      publicDesignMediaIds,
      legacyUseCaseBannerMediaIds
    );
    const solutionTabs = migratePublicHomeSolutionTabsV2(useCaseBanners, publicDesignMediaIds);
    const logoMarquee = migratePublicHomeLogoMarqueeV2(solutionTabs);
    const testimonials = migratePublicHomeTestimonialsV1(logoMarquee);
    const downloadCtaV2 = migratePublicHomeDownloadCtaV2(testimonials, {
      devicesMediaId: publicDesignMediaIds["home-store-download-devices"] ?? ""
    });
    const downloadCta = migratePublicHomeDownloadCtaV3(downloadCtaV2);
    if (
      !refinement.changed &&
      !useCaseBanners.changed &&
      !solutionTabs.changed &&
      !logoMarquee.changed &&
      !testimonials.changed &&
      !downloadCtaV2.changed &&
      !downloadCta.changed
    ) {
      continue;
    }
    await prisma.blockDefinition.update({
      where: { id: block.id },
      data: {
        defaultConfig: downloadCta.config as Prisma.InputJsonObject,
        defaultContentAr: downloadCta.contentAr as Prisma.InputJsonObject,
        defaultContentEn: downloadCta.contentEn as Prisma.InputJsonObject
      }
    });
  }

  const templateMigrationBlockKeys = [
    blockIdentityKey({ purpose: "HOME", rendererKey: "app_store_links", preset: "storeDownload" }),
    blockIdentityKey({ purpose: "HOME", rendererKey: "cta_banner", preset: "default" }),
    blockIdentityKey({ purpose: "HOME", rendererKey: "cards_grid", preset: "solutionTabs" })
  ];
  const templateSections = await prisma.templateSection.findMany({
    where: { blockDefinition: { key: { in: templateMigrationBlockKeys } } },
    select: {
      config: true,
      contentAr: true,
      contentEn: true,
      id: true,
      blockDefinition: { select: { widgetDefinition: { select: { key: true } } } }
    }
  });
  for (const section of templateSections) {
    const solutionTabs = migratePublicHomeSolutionTabsV2(
      {
        config: (section.config ?? {}) as PublicHomeBatch1WidgetState["config"],
        contentAr: section.contentAr as PublicHomeBatch1WidgetState["contentAr"],
        contentEn: section.contentEn as PublicHomeBatch1WidgetState["contentEn"],
        key: section.blockDefinition.widgetDefinition.key
      },
      publicDesignMediaIds
    );
    const migratedV2 = migratePublicHomeDownloadCtaV2(solutionTabs, {
      devicesMediaId: publicDesignMediaIds["home-store-download-devices"] ?? ""
    });
    const migrated = migratePublicHomeDownloadCtaV3(migratedV2);
    if (!solutionTabs.changed && !migratedV2.changed && !migrated.changed) continue;
    await prisma.templateSection.update({
      where: { id: section.id },
      data: {
        config: migrated.config as Prisma.InputJsonObject,
        contentAr: migrated.contentAr as Prisma.InputJsonObject,
        contentEn: migrated.contentEn as Prisma.InputJsonObject
      }
    });
  }
}

async function migratePublicAboutExperienceDefaults(
  publicDesignMediaIds: Record<string, string>
): Promise<void> {
  const desiredByBlockKey = new Map(
    buildPublicAboutSeed(publicDesignMediaIds).map((desired) => [
      blockIdentityKey({
        purpose: "ABOUT",
        rendererKey: desired.key,
        preset: presentationPreset(desired.config)
      }),
      desired
    ])
  );
  const blockKeys = [...desiredByBlockKey.keys()];
  const blocks = await prisma.blockDefinition.findMany({
    where: { key: { in: blockKeys } },
    select: {
      defaultConfig: true,
      defaultContentAr: true,
      defaultContentEn: true,
      id: true,
      key: true,
      widgetDefinition: { select: { key: true } }
    }
  });

  for (const block of blocks) {
    const desired = desiredByBlockKey.get(block.key);
    if (!desired) continue;
    const migrated = migratePublicAboutExperience(
      {
        config: (block.defaultConfig ?? {}) as PublicAboutExperienceWidgetState["config"],
        contentAr: block.defaultContentAr as PublicAboutExperienceWidgetState["contentAr"],
        contentEn: block.defaultContentEn as PublicAboutExperienceWidgetState["contentEn"],
        key: block.widgetDefinition.key
      },
      desired
    );
    if (!migrated.changed) continue;
    await prisma.blockDefinition.update({
      where: { id: block.id },
      data: {
        defaultConfig: migrated.config as Prisma.InputJsonObject,
        defaultContentAr: migrated.contentAr as Prisma.InputJsonObject,
        defaultContentEn: migrated.contentEn as Prisma.InputJsonObject
      }
    });
  }

  const templateSections = await prisma.templateSection.findMany({
    where: { blockDefinition: { key: { in: blockKeys } } },
    select: {
      blockDefinition: {
        select: { key: true, widgetDefinition: { select: { key: true } } }
      },
      config: true,
      contentAr: true,
      contentEn: true,
      id: true,
      template: { select: { purpose: true } }
    }
  });
  for (const section of templateSections) {
    if (section.template.purpose !== "ABOUT") continue;
    const desired = desiredByBlockKey.get(section.blockDefinition.key);
    if (!desired) continue;
    const migrated = migratePublicAboutExperience(
      {
        config: (section.config ?? {}) as PublicAboutExperienceWidgetState["config"],
        contentAr: section.contentAr as PublicAboutExperienceWidgetState["contentAr"],
        contentEn: section.contentEn as PublicAboutExperienceWidgetState["contentEn"],
        key: section.blockDefinition.widgetDefinition.key
      },
      desired
    );
    if (!migrated.changed) continue;
    await prisma.templateSection.update({
      where: { id: section.id },
      data: {
        config: migrated.config as Prisma.InputJsonObject,
        contentAr: migrated.contentAr as Prisma.InputJsonObject,
        contentEn: migrated.contentEn as Prisma.InputJsonObject
      }
    });
  }
}

async function migratePublicPricingCompositionDefaults(
  publicDesignMediaIds: Record<string, string>
): Promise<void> {
  const desiredByBlockKey = publicPricingDesiredStates(publicDesignMediaIds);
  const blockKeys = [...desiredByBlockKey.keys()];
  const blocks = await prisma.blockDefinition.findMany({
    where: { key: { in: blockKeys } },
    select: {
      id: true,
      key: true,
      defaultConfig: true,
      defaultContentAr: true,
      defaultContentEn: true,
      widgetDefinition: { select: { key: true } }
    }
  });

  for (const block of blocks) {
    const desired = desiredByBlockKey.get(block.key);
    if (!desired) continue;
    const purpose = block.key.startsWith("home.") ? "HOME" : "PRICING";
    const migrated = migratePublicPricingContentV2(
      purpose,
      {
        key: block.widgetDefinition.key,
        config: (block.defaultConfig ?? {}) as PublicHomeBatch1WidgetState["config"],
        contentAr: block.defaultContentAr as PublicHomeBatch1WidgetState["contentAr"],
        contentEn: block.defaultContentEn as PublicHomeBatch1WidgetState["contentEn"]
      },
      desired
    );
    if (!migrated.changed) continue;
    await prisma.blockDefinition.update({
      where: { id: block.id },
      data: {
        defaultConfig: migrated.config as Prisma.InputJsonObject,
        defaultContentAr: migrated.contentAr as Prisma.InputJsonObject,
        defaultContentEn: migrated.contentEn as Prisma.InputJsonObject
      }
    });
  }

  const templateSections = await prisma.templateSection.findMany({
    where: { blockDefinition: { key: { in: blockKeys } } },
    select: {
      id: true,
      config: true,
      contentAr: true,
      contentEn: true,
      template: { select: { purpose: true } },
      blockDefinition: {
        select: { key: true, widgetDefinition: { select: { key: true } } }
      }
    }
  });
  for (const section of templateSections) {
    if (section.template.purpose !== "HOME" && section.template.purpose !== "PRICING") continue;
    const desired = desiredByBlockKey.get(section.blockDefinition.key);
    if (!desired) continue;
    const migrated = migratePublicPricingContentV2(
      section.template.purpose,
      {
        key: section.blockDefinition.widgetDefinition.key,
        config: (section.config ?? {}) as PublicHomeBatch1WidgetState["config"],
        contentAr: section.contentAr as PublicHomeBatch1WidgetState["contentAr"],
        contentEn: section.contentEn as PublicHomeBatch1WidgetState["contentEn"]
      },
      desired
    );
    if (!migrated.changed) continue;
    await prisma.templateSection.update({
      where: { id: section.id },
      data: {
        config: migrated.config as Prisma.InputJsonObject,
        contentAr: migrated.contentAr as Prisma.InputJsonObject,
        contentEn: migrated.contentEn as Prisma.InputJsonObject
      }
    });
  }
}

async function migratePublicCtaAdminCoverageWidgets(
  homePage: Page | undefined,
  publicDesignMediaIds: Record<string, string>
): Promise<void> {
  if (!homePage) return;
  const desiredWidgets = buildPublicHomeSeed(publicDesignMediaIds);
  const widgets = await prisma.pageWidget.findMany({
    where: { pageId: homePage.id },
    include: { widgetDefinition: { select: { key: true } } }
  });

  for (const current of widgets) {
    const desired = desiredWidgets.find(
      (candidate) =>
        candidate.key === current.widgetDefinition.key && candidate.ordering === current.ordering
    );
    if (!desired) continue;
    const migrated = upgradePublicCtaWidget(
      {
        key: current.widgetDefinition.key,
        ordering: current.ordering,
        contentAr: current.contentAr as PublicCtaSeedObject,
        contentEn: current.contentEn as PublicCtaSeedObject,
        config: current.config as PublicCtaSeedObject
      },
      desired as PublicCtaWidgetState
    );
    if (!migrated.changed) continue;
    await prisma.pageWidget.update({
      where: { id: current.id },
      data: {
        contentAr: migrated.contentAr as Prisma.InputJsonObject,
        contentEn: migrated.contentEn as Prisma.InputJsonObject
      }
    });
  }
}

function hasWidgetPresentationPreset(config: Prisma.JsonValue, preset: string): boolean {
  if (typeof config !== "object" || config === null || Array.isArray(config)) return false;
  const presentation = (config as Prisma.JsonObject).presentation;
  return (
    typeof presentation === "object" &&
    presentation !== null &&
    !Array.isArray(presentation) &&
    (presentation as Prisma.JsonObject).preset === preset
  );
}

async function ensurePublicHomeIntegrationsWidget(
  homePage: Page | undefined,
  publicDesignMediaIds: Record<string, string>
): Promise<void> {
  if (!homePage) return;

  const widgets = await prisma.pageWidget.findMany({
    where: { pageId: homePage.id },
    include: { widgetDefinition: { select: { key: true } } },
    orderBy: { ordering: "asc" }
  });
  if (
    widgets.some((candidate) => hasWidgetPresentationPreset(candidate.config, "integrationsOrbit"))
  ) {
    return;
  }

  const showcase = widgets.find(
    (candidate) =>
      candidate.widgetDefinition.key === "cards_grid" &&
      hasWidgetPresentationPreset(candidate.config, "showcaseSlider")
  );
  if (!showcase) return;
  const featuresWheelV2 = widgets.find((candidate) =>
    hasWidgetPresentationPreset(candidate.config, "featuresWheelV2")
  );

  const integrationSeed = buildPublicHomeSeed(publicDesignMediaIds).find(
    (candidate) => candidate.config.presentation.preset === "integrationsOrbit"
  );
  if (!integrationSeed) throw new Error("Missing Home integrations seed.");

  const logoGrid = await prisma.widgetDefinition.findUniqueOrThrow({
    where: { key: "logo_grid" },
    select: { id: true }
  });
  const insertionAnchor = featuresWheelV2 ?? showcase;
  const insertionOrder = insertionAnchor.ordering + 1;

  await prisma.$transaction([
    prisma.pageWidget.updateMany({
      where: { pageId: homePage.id, ordering: { gt: insertionAnchor.ordering } },
      data: { ordering: { increment: 1 } }
    }),
    prisma.pageWidget.create({
      data: {
        pageId: homePage.id,
        widgetDefinitionId: logoGrid.id,
        blockDefinitionId: seedBlockDefinitionId(
          homePage.purpose,
          "logo_grid",
          integrationSeed.config
        ),
        ordering: insertionOrder,
        contentAr: integrationSeed.contentAr as Prisma.InputJsonObject,
        contentEn: integrationSeed.contentEn as Prisma.InputJsonObject,
        config: integrationSeed.config as Prisma.InputJsonObject,
        status: integrationSeed.status
      }
    })
  ]);
}

async function migratePublicHomeFeaturesWheelV2Terminal(homePage: Page | undefined): Promise<void> {
  if (!homePage) return;

  const widgets = await prisma.pageWidget.findMany({
    where: { pageId: homePage.id },
    include: { widgetDefinition: { select: { key: true } } },
    orderBy: { ordering: "asc" }
  });
  const current = widgets.find(
    (candidate) =>
      candidate.widgetDefinition.key === "cards_grid" &&
      hasWidgetPresentationPreset(candidate.config, "featuresWheelV2")
  );
  if (!current) return;

  const migrated = migratePublicHomeFeaturesV2TerminalV1({
    config: current.config as PublicHomeBatch1WidgetState["config"],
    contentAr: current.contentAr as PublicHomeBatch1WidgetState["contentAr"],
    contentEn: current.contentEn as PublicHomeBatch1WidgetState["contentEn"],
    key: current.widgetDefinition.key
  });
  if (!migrated.changed) return;

  await prisma.pageWidget.update({
    where: { id: current.id },
    data: {
      config: migrated.config as Prisma.InputJsonObject,
      contentAr: migrated.contentAr as Prisma.InputJsonObject,
      contentEn: migrated.contentEn as Prisma.InputJsonObject
    }
  });
}

async function migratePublicHomeFeatureLinks(homePage: Page | undefined): Promise<void> {
  if (!homePage) return;
  const pageWidgets = await prisma.pageWidget.findMany({
    where: { pageId: homePage.id },
    include: { widgetDefinition: { select: { key: true } } }
  });
  for (const pageWidget of pageWidgets) {
    const migrated = migratePublicHomeFeatureLinksV1({
      config: (pageWidget.config ?? {}) as PublicHomeBatch1WidgetState["config"],
      contentAr: pageWidget.contentAr as PublicHomeBatch1WidgetState["contentAr"],
      contentEn: pageWidget.contentEn as PublicHomeBatch1WidgetState["contentEn"],
      key: pageWidget.widgetDefinition.key
    });
    if (!migrated.changed) continue;
    await prisma.pageWidget.update({
      where: { id: pageWidget.id },
      data: {
        config: migrated.config as Prisma.InputJsonObject,
        contentAr: migrated.contentAr as Prisma.InputJsonObject,
        contentEn: migrated.contentEn as Prisma.InputJsonObject
      }
    });
  }
}

async function seedPageWidgets(
  pages: Map<string, Page>,
  publicDesignMediaIds: Record<string, string>,
  initializeManagedContent: boolean,
  featureCategoryIds: ReadonlyMap<PublicFeatureCategoryKey, string>
): Promise<void> {
  await ensureNotFoundPageWidget(pages.get("page-not-found"));

  if (!initializeManagedContent) {
    await migrateShowcaseSliderWidget(pages.get("home"), publicDesignMediaIds);
    await migrateUseCasesSectionWidget(pages.get("home"));
    await migratePublicHomeBatch1Widgets(pages.get("home"), publicDesignMediaIds);
    await migratePublicHomeFeaturesWheelV2Terminal(pages.get("home"));
    await ensurePublicHomeIntegrationsWidget(pages.get("home"), publicDesignMediaIds);
    await migratePublicCtaAdminCoverageWidgets(pages.get("home"), publicDesignMediaIds);
    await migrateAboutPageWidgets(pages.get("about-us"), publicDesignMediaIds);
    await migrateFeaturesIndexWidgets(
      pages.get("features"),
      featureCategoryIds,
      publicDesignMediaIds["features-index-board"],
      publicDesignMediaIds["home-store-download-devices"]
    );
    await migratePricingPageWidgets(pages.get("pricing"));
    await migrateBlogsIndexWidgets(pages.get("blogs"));
    await migrateOnboardingPageWidgets(pages.get("onboarding"));
    await migrateFaqsPageWidgets(pages.get("faqs"), publicDesignMediaIds);
    await migrateContactPageWidgets(pages.get("contact-us"), publicDesignMediaIds);
    for (const policyPage of publicPolicyPageSeeds) {
      await migratePolicyPageWidgets(pages.get(policyPage.pageKey), policyPage.pageKey);
    }
    await ensureAdditionalBlogPageWidgets(pages);
    return;
  }
  const publicHomeCollections = buildPublicHomeCollectionSeed(publicDesignMediaIds);
  await createWidgetsForPage(
    pages.get("home"),
    buildPublicHomeSeed(publicDesignMediaIds).map((pageWidget) =>
      widget(pageWidget.key, pageWidget.ordering, {
        ar: pageWidget.contentAr as Prisma.InputJsonObject,
        en: pageWidget.contentEn as Prisma.InputJsonObject,
        config: pageWidget.config as Prisma.InputJsonObject
      })
    )
  );
  await migratePublicHomeFeaturesWheelV2Terminal(pages.get("home"));

  await createWidgetsForPage(
    pages.get("about-us"),
    buildPublicAboutSeed(publicDesignMediaIds).map((pageWidget) =>
      widget(pageWidget.key, pageWidget.ordering, {
        ar: pageWidget.contentAr as Prisma.InputJsonObject,
        en: pageWidget.contentEn as Prisma.InputJsonObject,
        config: pageWidget.config as Prisma.InputJsonObject
      })
    )
  );

  await createWidgetsForPage(
    pages.get("features"),
    featureIndexWidgets(
      featureCategoryIds,
      publicDesignMediaIds["features-index-board"],
      publicDesignMediaIds["home-store-download-devices"]
    )
  );

  await createWidgetsForPage(pages.get("pricing"), pricingPageWidgets());

  await createWidgetsForPage(pages.get("blogs"), blogsIndexWidgets());

  for (const { pageKey: key, excerptAr, excerptEn } of publicHomeCollections.blogPosts) {
    await createWidgetsForPage(pages.get(key), [
      widget("inner_hero", 0, {
        ar: { title: pages.get(key)?.titleAr, description: excerptAr },
        en: { title: pages.get(key)?.titleEn, description: excerptEn },
        config: { showBreadcrumbs: true }
      }),
      widget("blog_post_content", 1, {
        ar: { html: articleParagraph(excerptAr) },
        en: { html: articleParagraph(excerptEn) }
      }),
      { key: "blog_listing", ordering: 2, ...relatedArticlesDefaults }
    ]);
  }

  await ensureAdditionalBlogPageWidgets(pages);

  await createWidgetsForPage(pages.get("onboarding"), onboardingPageWidgets());

  await createWidgetsForPage(pages.get("faqs"), faqsPageWidgets(publicDesignMediaIds));

  await createWidgetsForPage(pages.get("contact-us"), contactPageWidgets(publicDesignMediaIds));

  for (const policyPage of publicPolicyPageSeeds) {
    await createWidgetsForPage(
      pages.get(policyPage.pageKey),
      policyPageWidgets(policyPage.pageKey)
    );
  }

  await migrateShowcaseSliderWidget(pages.get("home"), publicDesignMediaIds);
  await migrateUseCasesSectionWidget(pages.get("home"));
  await migratePublicHomeBatch1Widgets(pages.get("home"), publicDesignMediaIds);
  await migratePublicCtaAdminCoverageWidgets(pages.get("home"), publicDesignMediaIds);
}

async function migrateShowcaseSliderWidget(
  homePage: Page | undefined,
  publicDesignMediaIds: Record<string, string>
): Promise<void> {
  if (!homePage) return;
  const cardsGrid = await prisma.widgetDefinition.findUnique({ where: { key: "cards_grid" } });
  if (!cardsGrid) return;
  const widgets = await prisma.pageWidget.findMany({
    where: { pageId: homePage.id, widgetDefinitionId: cardsGrid.id },
    orderBy: { ordering: "asc" }
  });
  const showcase = widgets.find((candidate) => {
    const config = candidate.config as Prisma.JsonObject;
    const presentation = config.presentation;
    return (
      typeof presentation === "object" &&
      presentation !== null &&
      !Array.isArray(presentation) &&
      (presentation as Prisma.JsonObject).preset === "showcaseSlider"
    );
  });
  if (!showcase) return;

  const migrated = migrateShowcaseSliderV2({
    config: showcase.config as Prisma.JsonObject,
    contentAr: showcase.contentAr as Prisma.JsonObject,
    contentEn: showcase.contentEn as Prisma.JsonObject,
    defaultIconMediaId: publicDesignMediaIds["brand-logo-mark"] ?? ""
  });
  if (!migrated.changed) return;

  await prisma.pageWidget.update({
    where: { id: showcase.id },
    data: {
      config: migrated.config as Prisma.InputJsonObject,
      contentAr: migrated.contentAr as Prisma.InputJsonObject,
      contentEn: migrated.contentEn as Prisma.InputJsonObject
    }
  });
}

async function migrateUseCasesSectionWidget(homePage: Page | undefined): Promise<void> {
  if (!homePage) return;
  const featureListing = await prisma.widgetDefinition.findUnique({
    where: { key: "feature_listing" }
  });
  if (!featureListing) return;

  const widgets = await prisma.pageWidget.findMany({
    where: { pageId: homePage.id, widgetDefinitionId: featureListing.id },
    orderBy: { ordering: "asc" }
  });
  const useCases = widgets.find((candidate) => {
    const config = candidate.config as Prisma.JsonObject;
    const presentation = config.presentation;
    if (typeof presentation !== "object" || presentation === null || Array.isArray(presentation)) {
      return false;
    }
    const preset = (presentation as Prisma.JsonObject).preset;
    return preset === "featureSlider" || preset === "useCasesSlider";
  });
  if (!useCases) return;

  const migrated = migrateUseCasesSectionV1({
    config: useCases.config as Prisma.JsonObject,
    contentAr: useCases.contentAr as Prisma.JsonObject,
    contentEn: useCases.contentEn as Prisma.JsonObject
  });
  const motionCarousel = migrateUseCasesMotionCarouselV1({
    config: migrated.config as unknown as PublicHomeBatch1WidgetState["config"],
    contentAr: migrated.contentAr as unknown as PublicHomeBatch1WidgetState["contentAr"],
    contentEn: migrated.contentEn as unknown as PublicHomeBatch1WidgetState["contentEn"],
    key: "feature_listing"
  });
  const fullBleed = migrateUseCasesFullBleedV2(motionCarousel);
  if (!migrated.changed && !motionCarousel.changed && !fullBleed.changed) return;

  await prisma.pageWidget.update({
    where: { id: useCases.id },
    data: {
      config: fullBleed.config as Prisma.InputJsonObject,
      contentAr: fullBleed.contentAr as Prisma.InputJsonObject,
      contentEn: fullBleed.contentEn as Prisma.InputJsonObject
    }
  });
}

async function migrateAboutPageWidgets(
  aboutPage: Page | undefined,
  publicDesignMediaIds: Record<string, string>
): Promise<void> {
  if (!aboutPage) return;
  const current = await prisma.pageWidget.findMany({
    where: { pageId: aboutPage.id },
    orderBy: { ordering: "asc" },
    include: { widgetDefinition: { select: { key: true } } }
  });
  const replacements = buildPublicAboutSeed(publicDesignMediaIds);
  const legacyComposition = isLegacyAboutPlaceholderComposition(
    current.map((candidate) => ({
      contentEn: candidate.contentEn as Prisma.JsonObject,
      key: candidate.widgetDefinition.key,
      ordering: candidate.ordering
    }))
  );
  if (legacyComposition) {
    const definitions = await prisma.widgetDefinition.findMany({
      where: { key: { in: [...new Set(replacements.map((replacement) => replacement.key))] } },
      select: { id: true, key: true }
    });
    const definitionIds = new Map(definitions.map((definition) => [definition.key, definition.id]));
    const creates = replacements.map((replacement) => {
      const widgetDefinitionId = definitionIds.get(replacement.key);
      if (!widgetDefinitionId) {
        throw new Error(`About migration is missing widget definition: ${replacement.key}`);
      }
      return prisma.pageWidget.create({
        data: {
          pageId: aboutPage.id,
          widgetDefinitionId,
          blockDefinitionId: seedBlockDefinitionId(
            aboutPage.purpose,
            replacement.key,
            replacement.config
          ),
          contentAr: replacement.contentAr as Prisma.InputJsonObject,
          contentEn: replacement.contentEn as Prisma.InputJsonObject,
          config: replacement.config as Prisma.InputJsonObject,
          ordering: replacement.ordering,
          status: replacement.status
        }
      });
    });

    await prisma.$transaction([
      prisma.pageWidget.deleteMany({ where: { pageId: aboutPage.id } }),
      prisma.page.update({ where: { id: aboutPage.id }, data: { seoJson: publicAboutSeo } }),
      ...creates
    ]);
    return;
  }

  const desiredByIdentity = new Map(
    replacements.map((replacement) => [
      `${replacement.key}:${presentationPreset(replacement.config)}`,
      replacement
    ])
  );
  for (const candidate of current) {
    const desired = desiredByIdentity.get(
      `${candidate.widgetDefinition.key}:${presentationPreset(candidate.config)}`
    );
    if (!desired) continue;
    const migrated = migratePublicAboutExperience(
      {
        config: (candidate.config ?? {}) as PublicAboutExperienceWidgetState["config"],
        contentAr: candidate.contentAr as PublicAboutExperienceWidgetState["contentAr"],
        contentEn: candidate.contentEn as PublicAboutExperienceWidgetState["contentEn"],
        key: candidate.widgetDefinition.key
      },
      desired
    );
    if (!migrated.changed) continue;
    await prisma.pageWidget.update({
      where: { id: candidate.id },
      data: {
        config: migrated.config as Prisma.InputJsonObject,
        contentAr: migrated.contentAr as Prisma.InputJsonObject,
        contentEn: migrated.contentEn as Prisma.InputJsonObject
      }
    });
  }
}

function widget(
  key: RendererKey,
  ordering: number,
  data: {
    ar: Prisma.InputJsonObject;
    en: Prisma.InputJsonObject;
    config?: Prisma.InputJsonObject;
  }
) {
  return {
    key,
    ordering,
    contentAr: data.ar,
    contentEn: data.en,
    config: data.config ?? { localPlaceholder: true }
  };
}

function seedBlockDefinitionId(
  purpose: Page["purpose"],
  rendererKey: string,
  config: unknown
): string {
  if (!purpose) throw new Error(`Cannot seed ${rendererKey} without a Page purpose.`);
  const key = blockIdentityKey({
    purpose,
    rendererKey,
    preset: presentationPreset(config)
  });
  const id = seedBlockDefinitionIds.get(key);
  if (!id) throw new Error(`Missing seeded Block definition ${key}.`);
  return id;
}

async function createWidgetsForPage(
  page: Page | undefined,
  widgets: ReturnType<typeof widget>[]
): Promise<void> {
  if (!page) return;
  for (const pageWidget of widgets) {
    const definition = await prisma.widgetDefinition.findUniqueOrThrow({
      where: { key: pageWidget.key }
    });
    await prisma.pageWidget.create({
      data: {
        pageId: page.id,
        widgetDefinitionId: definition.id,
        blockDefinitionId: seedBlockDefinitionId(page.purpose, pageWidget.key, pageWidget.config),
        contentAr: pageWidget.contentAr,
        contentEn: pageWidget.contentEn,
        config: pageWidget.config,
        ordering: pageWidget.ordering,
        status: "ACTIVE"
      }
    });
  }
}

async function ensureNotFoundPageWidget(page: Page | undefined): Promise<void> {
  if (!page) return;
  const widgetCount = await prisma.pageWidget.count({ where: { pageId: page.id } });
  if (widgetCount > 0) return;

  await createWidgetsForPage(page, [
    widget("status_message", 0, {
      ar: {
        eyebrow: "خطأ 404",
        title: "عذراً، هذه الصفحة غير موجودة",
        description:
          "قد يكون الرابط قد تغيّر أو لم يعد متاحاً. يمكنك العودة إلى الصفحة الرئيسية ومتابعة التصفح.",
        primaryCtaLabel: "العودة إلى الرئيسية"
      },
      en: {
        eyebrow: "Error 404",
        title: "Sorry, this page isn’t here",
        description:
          "The link may have changed or is no longer available. Return home to continue exploring Taskedin.",
        primaryCtaLabel: "Back to home"
      },
      config: { primaryCtaLink: "/" }
    })
  ]);
}

async function ensureAdditionalBlogPageWidgets(pages: Map<string, Page>): Promise<void> {
  for (const seed of publicBlogAdditionalPageSeeds) {
    const page = pages.get(seed.pageKey);
    if (!page) throw new Error(`Missing Blog page ${seed.pageKey}.`);
    const widgetCount = await prisma.pageWidget.count({ where: { pageId: page.id } });
    if (widgetCount > 0) continue;
    await createWidgetsForPage(page, [
      widget("inner_hero", 0, {
        ar: { title: seed.titleAr, description: seed.excerptAr },
        en: { title: seed.titleEn, description: seed.excerptEn },
        config: { showBreadcrumbs: true }
      }),
      widget("blog_post_content", 1, {
        ar: { html: articleParagraph(seed.excerptAr) },
        en: { html: articleParagraph(seed.excerptEn) }
      }),
      { key: "blog_listing", ordering: 2, ...relatedArticlesDefaults }
    ]);
  }
}

function isLocalPlaceholderJson(value: Prisma.JsonValue | null | undefined) {
  return (
    value !== null &&
    value !== undefined &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    value.localPlaceholder === true
  );
}

async function seedPublicBlogContent(
  pages: Map<string, Page>,
  publicDesignMediaIds: Record<string, string>,
  categoryIds: ReadonlyMap<PublicBlogCategoryKey, string>,
  tagIds: ReadonlyMap<PublicBlogTagKey, string>
): Promise<void> {
  const homeBlogSeeds = buildPublicHomeCollectionSeed(publicDesignMediaIds).blogPosts;
  const categoryKeys: PublicBlogCategoryKey[] = ["work-management", "meetings", "task-management"];
  const tagKeys: PublicBlogTagKey[][] = [
    ["operations", "accountability"],
    ["clarity", "operations"],
    ["follow-up", "clarity"]
  ];
  for (const [index, seed] of homeBlogSeeds.entries()) {
    const page = pages.get(seed.pageKey);
    const categoryId = categoryIds.get(categoryKeys[index]!);
    if (!page || !categoryId) throw new Error(`Missing Blog page or category for ${seed.pageKey}.`);
    const existing = await prisma.blogPost.findUnique({ where: { pageId: page.id } });
    if (!existing || !isLocalPlaceholderJson(existing.seoJson)) continue;
    const post = await prisma.blogPost.update({
      where: { id: existing.id },
      data: {
        categoryId,
        readingTimeMinutesAr: 6 + index,
        readingTimeMinutesEn: 4 + index,
        isFeatured: true,
        featuredOrder: index,
        ...(index === 0 ? { coverMediaId: publicDesignMediaIds["blogs-featured-article"] } : {})
      }
    });
    const ctaUpgrade = upgradeCollectionCtaLabels(
      {
        ctaLabelAr: post.ctaLabelAr,
        ctaLabelEn: post.ctaLabelEn,
        id: seed.pageKey,
        ordering: post.featuredOrder ?? -1,
        titleAr: post.titleAr,
        titleEn: post.titleEn
      },
      {
        ctaLabelAr: publicBlogCtaLabels.ar,
        ctaLabelEn: publicBlogCtaLabels.en,
        id: seed.pageKey,
        ordering: index,
        titleAr: seed.titleAr,
        titleEn: seed.titleEn
      }
    );
    if (ctaUpgrade) {
      await prisma.blogPost.update({ where: { id: post.id }, data: ctaUpgrade });
    }
    for (const tagKey of tagKeys[index] ?? []) {
      const tagId = tagIds.get(tagKey);
      if (!tagId) throw new Error(`Missing Blog tag ${tagKey}.`);
      await prisma.blogPostTag.upsert({
        where: { blogPostId_tagId: { blogPostId: post.id, tagId } },
        update: {},
        create: { blogPostId: post.id, tagId }
      });
    }
  }

  for (const [index, seed] of publicBlogAdditionalPageSeeds.entries()) {
    const page = pages.get(seed.pageKey);
    const categoryId = categoryIds.get(seed.categoryKey);
    if (!page || !categoryId) throw new Error(`Missing Blog page or category for ${seed.pageKey}.`);
    const post = await prisma.blogPost.upsert({
      where: { pageId: page.id },
      update: {},
      create: {
        pageId: page.id,
        categoryId,
        titleAr: seed.titleAr,
        titleEn: seed.titleEn,
        slugAr: seed.slugAr,
        slugEn: seed.slugEn,
        excerptAr: seed.excerptAr,
        excerptEn: seed.excerptEn,
        ctaLabelAr: publicBlogCtaLabels.ar,
        ctaLabelEn: publicBlogCtaLabels.en,
        contentAr: articleParagraph(seed.excerptAr),
        contentEn: articleParagraph(seed.excerptEn),
        readingTimeMinutesAr: seed.readingTimeMinutesAr,
        readingTimeMinutesEn: seed.readingTimeMinutesEn,
        isFeatured: false,
        featuredOrder: index + 3,
        status: "PUBLISHED",
        publishedAt: new Date(seed.publishedAt),
        seoJson: { localPlaceholder: true },
        ogJson: { localPlaceholder: true },
        indexable: true
      }
    });
    const ctaUpgrade = upgradeCollectionCtaLabels(
      {
        ctaLabelAr: post.ctaLabelAr,
        ctaLabelEn: post.ctaLabelEn,
        id: seed.pageKey,
        ordering: post.featuredOrder ?? -1,
        titleAr: post.titleAr,
        titleEn: post.titleEn
      },
      {
        ctaLabelAr: publicBlogCtaLabels.ar,
        ctaLabelEn: publicBlogCtaLabels.en,
        id: seed.pageKey,
        ordering: index + 3,
        titleAr: seed.titleAr,
        titleEn: seed.titleEn
      }
    );
    if (ctaUpgrade) {
      await prisma.blogPost.update({ where: { id: post.id }, data: ctaUpgrade });
    }
    for (const tagKey of seed.tagKeys) {
      const tagId = tagIds.get(tagKey);
      if (!tagId) throw new Error(`Missing Blog tag ${tagKey}.`);
      await prisma.blogPostTag.upsert({
        where: { blogPostId_tagId: { blogPostId: post.id, tagId } },
        update: {},
        create: { blogPostId: post.id, tagId }
      });
    }
  }
}

async function migratePublicHomeBlogListing(homePage: Page | undefined, pages: Map<string, Page>) {
  if (!homePage) return;
  const pageIds = publicHomeBlogPages.flatMap((seed) => {
    const page = pages.get(seed.pageKey);
    return page ? [page.id] : [];
  });
  const posts = await prisma.blogPost.findMany({
    where: { pageId: { in: pageIds } },
    select: { id: true, pageId: true }
  });
  const postsByPageId = new Map(posts.map((post) => [post.pageId, post.id]));
  const selectedBlogPostIds = pageIds.flatMap((pageId) => {
    const postId = postsByPageId.get(pageId);
    return postId ? [postId] : [];
  });
  const current = await prisma.pageWidget.findFirst({
    where: { pageId: homePage.id, widgetDefinition: { key: "blog_listing" } },
    include: { widgetDefinition: { select: { key: true } } }
  });
  if (!current) return;
  const migrated = migratePublicHomeBlogListingV1(
    {
      config: current.config as unknown as PublicHomeBatch1WidgetState["config"],
      contentAr: current.contentAr as unknown as PublicHomeBatch1WidgetState["contentAr"],
      contentEn: current.contentEn as unknown as PublicHomeBatch1WidgetState["contentEn"],
      key: current.widgetDefinition.key
    },
    selectedBlogPostIds
  );
  if (!migrated.changed) return;
  await prisma.pageWidget.update({
    where: { id: current.id },
    data: {
      config: migrated.config as Prisma.InputJsonObject,
      contentAr: migrated.contentAr as Prisma.InputJsonObject,
      contentEn: migrated.contentEn as Prisma.InputJsonObject
    }
  });
}

async function seedCollections(
  pages: Map<string, Page>,
  publicDesignMediaIds: Record<string, string>,
  blogCategoryIds: ReadonlyMap<PublicBlogCategoryKey, string>,
  blogTagIds: ReadonlyMap<PublicBlogTagKey, string>
): Promise<void> {
  const publicHomeCollections = buildPublicHomeCollectionSeed(publicDesignMediaIds);
  const publicHomeBlogPublishedAt = Date.now();
  const featureCategory = await prisma.featureCategory.upsert({
    where: { slugEn: "local-validation" },
    update: {
      nameAr: "تصنيف محلي تجريبي",
      nameEn: "Local Validation",
      descriptionAr: "مزايا تاسكدين لإدارة مهام الفريق ومتابعتها.",
      descriptionEn: "Taskedin features for organizing and tracking team tasks.",
      ordering: 0
    },
    create: {
      nameAr: "تصنيف محلي تجريبي",
      nameEn: "Local Validation",
      slugAr: "local-validation",
      slugEn: "local-validation",
      descriptionAr: "مزايا تاسكدين لإدارة مهام الفريق ومتابعتها.",
      descriptionEn: "Taskedin features for organizing and tracking team tasks.",
      ordering: 0
    }
  });
  void featureCategory;

  const blogCategoryId = blogCategoryIds.get("work-management");
  const blogTagId = blogTagIds.get("operations");
  if (!blogCategoryId || !blogTagId) throw new Error("Missing seeded Blog taxonomy.");

  for (const blogSeed of publicHomeCollections.blogPosts) {
    const page = pages.get(blogSeed.pageKey);
    if (!page) continue;
    const existing = await prisma.blogPost.findFirst({ where: { pageId: page.id } });
    const data = {
      pageId: page.id,
      categoryId: blogCategoryId,
      titleAr: page.titleAr,
      titleEn: page.titleEn,
      slugAr: page.slugAr,
      slugEn: page.slugEn,
      excerptAr: blogSeed.excerptAr,
      excerptEn: blogSeed.excerptEn,
      ctaLabelAr: publicBlogCtaLabels.ar,
      ctaLabelEn: publicBlogCtaLabels.en,
      contentAr: articleParagraph(blogSeed.excerptAr),
      contentEn: articleParagraph(blogSeed.excerptEn),
      coverMediaId: blogSeed.coverMediaId,
      status: "PUBLISHED" as const,
      publishedAt: new Date(publicHomeBlogPublishedAt + blogSeed.publishedAtOffsetMs),
      seoJson: { localPlaceholder: true },
      ogJson: { localPlaceholder: true },
      indexable: true
    };
    const post = existing
      ? await prisma.blogPost.update({ where: { id: existing.id }, data })
      : await prisma.blogPost.create({ data });
    await prisma.blogPostTag.upsert({
      where: { blogPostId_tagId: { blogPostId: post.id, tagId: blogTagId } },
      update: {},
      create: { blogPostId: post.id, tagId: blogTagId }
    });
  }
}

function isUntouchedLegacyPricingPlan(plan: {
  currency: string | null;
  descriptionAr: string | null;
  descriptionEn: string | null;
  monthlyPrice: Prisma.Decimal | null;
  nameEn: string;
  yearlyPrice: Prisma.Decimal | null;
}) {
  return (
    [
      "Plan One — Pending approval",
      "Plan Two — Pending approval",
      "Plan Three — Pending approval"
    ].includes(plan.nameEn) &&
    plan.descriptionEn === "Local commercial placeholder pending content-owner approval." &&
    plan.descriptionAr === "بيانات تجارية محلية تجريبية بانتظار اعتماد مسؤول المحتوى." &&
    plan.monthlyPrice === null &&
    plan.yearlyPrice === null &&
    plan.currency === null
  );
}

const previousPricingPlanCopyByKey = {
  starter: {
    ctaLabelAr: "ابدأ مع الأساسية",
    ctaLabelEn: "Start with Core",
    descriptionAr: "للفرق الصغيرة التي تريد تنظيم المهام والاجتماعات والمتابعة في مكان واحد.",
    descriptionEn: "For small teams ready to organize tasks, meetings, and follow-up in one place.",
    nameAr: "Taskedin الأساسية",
    nameEn: "Taskedin Core"
  },
  growth: {
    ctaLabelAr: "اختر باقة الفرق",
    ctaLabelEn: "Choose Teams",
    descriptionAr:
      "للفرق المتنامية التي تحتاج إلى أتمتة العمل ورؤية أعمق للأداء والقدرة الاستيعابية.",
    descriptionEn:
      "For growing teams that need workflow automation and deeper visibility into performance and capacity.",
    nameAr: "Taskedin للفرق",
    nameEn: "Taskedin Teams"
  },
  enterprise: {
    ctaLabelAr: "ابدأ مع باقة الأعمال",
    ctaLabelEn: "Start with Business",
    descriptionAr: "للمنظمات التي تدير عمليات متعددة وتحتاج إلى حوكمة ورؤية تنفيذية ودعم أولوية.",
    descriptionEn:
      "For organizations running complex operations with executive visibility, governance, and priority support.",
    nameAr: "Taskedin للأعمال",
    nameEn: "Taskedin Business"
  }
} as const;

function canonicalPricingPlanCopyUpdate(
  current: {
    ctaLabelAr: string | null;
    ctaLabelEn: string | null;
    descriptionAr: string | null;
    descriptionEn: string | null;
    featuresJson: Prisma.JsonValue | null;
    nameAr: string;
    nameEn: string;
  },
  desired: (typeof pricingPlanSeeds)[number]
): Prisma.PricingPlanUpdateInput {
  const previous =
    previousPricingPlanCopyByKey[desired.key as keyof typeof previousPricingPlanCopyByKey];
  if (!previous) return {};
  const update: Prisma.PricingPlanUpdateInput = {};
  if (current.ctaLabelAr === previous.ctaLabelAr) update.ctaLabelAr = desired.ctaLabelAr;
  if (current.ctaLabelEn === previous.ctaLabelEn) update.ctaLabelEn = desired.ctaLabelEn;
  if (current.descriptionAr === previous.descriptionAr) {
    update.descriptionAr = desired.descriptionAr;
  }
  if (current.descriptionEn === previous.descriptionEn) {
    update.descriptionEn = desired.descriptionEn;
  }
  if (current.nameAr === previous.nameAr) update.nameAr = desired.nameAr;
  if (current.nameEn === previous.nameEn) update.nameEn = desired.nameEn;
  const previousIncludedPlan =
    desired.key === "growth"
      ? { ar: "كل ما في الباقة الأساسية", en: "Everything in Core" }
      : desired.key === "enterprise"
        ? { ar: "كل ما في باقة الفرق", en: "Everything in Teams" }
        : null;
  if (
    previousIncludedPlan &&
    current.featuresJson &&
    typeof current.featuresJson === "object" &&
    !Array.isArray(current.featuresJson)
  ) {
    const details = structuredClone(current.featuresJson) as Prisma.JsonObject;
    const features = details.features;
    const firstFeature = Array.isArray(features) ? features[0] : null;
    if (
      Array.isArray(features) &&
      firstFeature &&
      typeof firstFeature === "object" &&
      !Array.isArray(firstFeature) &&
      firstFeature.ar === previousIncludedPlan.ar &&
      firstFeature.en === previousIncludedPlan.en
    ) {
      const desiredFirstFeature = desired.details.features[0];
      if (desiredFirstFeature) {
        details.features = [
          { ...firstFeature, ar: desiredFirstFeature.ar, en: desiredFirstFeature.en },
          ...features.slice(1)
        ];
        update.featuresJson = details as Prisma.InputJsonObject;
      }
    }
  }
  return update;
}

function isUntouchedLegacyPricingSeo(value: Prisma.JsonValue | null | undefined) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const seo = value as Prisma.JsonObject;
  return (
    seo.metaTitleAr === "الأسعار - محلي تجريبي" &&
    seo.metaTitleEn === "Pricing - Local development placeholder" &&
    seo.metaDescriptionAr === "محتوى محلي تجريبي. TBD - to be provided by client." &&
    seo.metaDescriptionEn === "Local development placeholder. TBD - to be provided by client."
  );
}

function pricingSeedState(seed: {
  key: string;
  contentAr: Record<string, unknown>;
  contentEn: Record<string, unknown>;
  config: Record<string, unknown>;
}): PublicHomeBatch1WidgetState {
  return {
    key: seed.key,
    contentAr: seed.contentAr as PublicHomeBatch1WidgetState["contentAr"],
    contentEn: seed.contentEn as PublicHomeBatch1WidgetState["contentEn"],
    config: seed.config as PublicHomeBatch1WidgetState["config"]
  };
}

function publicPricingDesiredStates(publicDesignMediaIds?: Record<string, string>) {
  const desired = new Map<string, PublicHomeBatch1WidgetState>();
  if (publicDesignMediaIds) {
    const homePricing = buildPublicHomeSeed(publicDesignMediaIds).find(
      (candidate) => candidate.key === "pricing_teaser"
    );
    if (homePricing) {
      const state = pricingSeedState(homePricing);
      desired.set(
        blockIdentityKey({
          purpose: "HOME",
          rendererKey: state.key,
          preset: presentationPreset(state.config)
        }),
        state
      );
    }
  }
  for (const pricingWidget of buildPublicPricingSeed()) {
    const state = pricingSeedState(pricingWidget);
    desired.set(
      blockIdentityKey({
        purpose: "PRICING",
        rendererKey: state.key,
        preset: presentationPreset(state.config)
      }),
      state
    );
  }
  return desired;
}

function isUntouchedLegacyPricingComparison(value: Prisma.JsonValue) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Prisma.JsonObject;
  const cells = candidate.cells;
  return (
    candidate.tooltipEn === "Value pending content-owner approval." &&
    candidate.tooltipAr === "القيمة بانتظار اعتماد مسؤول المحتوى." &&
    Boolean(cells) &&
    typeof cells === "object" &&
    !Array.isArray(cells) &&
    Object.values(cells as Prisma.JsonObject).every(
      (cell) =>
        Boolean(cell) &&
        typeof cell === "object" &&
        !Array.isArray(cell) &&
        (cell as Prisma.JsonObject).kind === "missing"
    )
  );
}

async function seedPricing(
  faqCategoryIds: ReadonlyMap<PublicFaqCategoryKey, string>
): Promise<void> {
  const moduleByKey = new Map<string, { id: string }>();
  for (const [ordering, moduleSeed] of pricingModuleSeeds.entries()) {
    const names: string[] = [
      moduleSeed.nameEn,
      ...("legacyNameEn" in moduleSeed ? [moduleSeed.legacyNameEn] : [])
    ];
    const existing = await prisma.pricingModule.findFirst({ where: { nameEn: { in: names } } });
    const data = {
      nameAr: moduleSeed.nameAr,
      nameEn: moduleSeed.nameEn,
      tooltipAr: moduleSeed.tooltipAr,
      tooltipEn: moduleSeed.tooltipEn,
      ordering
    };
    const untouchedLegacy =
      existing &&
      "legacyNameEn" in moduleSeed &&
      existing.nameEn === moduleSeed.legacyNameEn &&
      existing.tooltipEn === "Module description pending content-owner approval." &&
      existing.tooltipAr === "وصف الوحدة بانتظار اعتماد مسؤول المحتوى.";
    const module = existing
      ? untouchedLegacy
        ? await prisma.pricingModule.update({ where: { id: existing.id }, data })
        : existing
      : await prisma.pricingModule.create({ data });
    moduleByKey.set(moduleSeed.key, module);
  }

  for (const planSeed of pricingPlanSeeds) {
    let existing = await prisma.pricingPlan.findUnique({ where: { key: planSeed.key } });
    if (existing) {
      const copyUpdate = canonicalPricingPlanCopyUpdate(existing, planSeed);
      if (Object.keys(copyUpdate).length) {
        existing = await prisma.pricingPlan.update({
          where: { id: existing.id },
          data: copyUpdate
        });
      }
    }
    const data = {
      key: planSeed.key,
      nameAr: planSeed.nameAr,
      nameEn: planSeed.nameEn,
      descriptionAr: planSeed.descriptionAr,
      descriptionEn: planSeed.descriptionEn,
      monthlyPrice: planSeed.monthlyPrice,
      yearlyPrice: planSeed.yearlyPrice,
      monthlyPriceBeforeDiscount: planSeed.monthlyPriceBeforeDiscount,
      yearlyPriceBeforeDiscount: planSeed.yearlyPriceBeforeDiscount,
      currency: planSeed.currency,
      isMostPopular: planSeed.isMostPopular,
      ordering: planSeed.ordering,
      ctaLabelAr: planSeed.ctaLabelAr,
      ctaLabelEn: planSeed.ctaLabelEn,
      ctaExternalLinkKey: "free_trial",
      featuresJson: planSeed.details as Prisma.InputJsonObject,
      status: "PUBLISHED" as const
    };
    const shouldReconcile = !existing || isUntouchedLegacyPricingPlan(existing);
    const plan = existing
      ? shouldReconcile
        ? await prisma.pricingPlan.update({ where: { id: existing.id }, data })
        : existing
      : await prisma.pricingPlan.create({
          data: { ...data, showTrialButton: planSeed.showTrialButton }
        });
    if (!shouldReconcile) continue;

    await prisma.pricingPlanModule.deleteMany({ where: { pricingPlanId: plan.id } });
    for (const moduleKey of planSeed.moduleKeys) {
      const module = moduleByKey.get(moduleKey);
      if (!module) throw new Error(`Missing Pricing module seed ${moduleKey}.`);
      await prisma.pricingPlanModule.create({
        data: { pricingPlanId: plan.id, pricingModuleId: module.id }
      });
    }
  }

  const comparisonRows = await prisma.pricingComparisonRow.findMany();
  const legacyComparisonIds = comparisonRows
    .filter((row) => isUntouchedLegacyPricingComparison(row.values))
    .map((row) => row.id);
  if (legacyComparisonIds.length) {
    await prisma.pricingComparisonRow.deleteMany({ where: { id: { in: legacyComparisonIds } } });
  }
  for (const seed of pricingComparisonSeeds) {
    const existing = await prisma.pricingComparisonRow.findFirst({
      where: { labelEn: seed.labelEn }
    });
    if (!existing) {
      await prisma.pricingComparisonRow.create({
        data: { ...seed, values: seed.values as Prisma.InputJsonObject }
      });
    }
  }

  const categoryId = faqCategoryIds.get("pricing");
  if (!categoryId) throw new Error("Missing FAQ pricing category.");
  for (const [ordering, faq] of pricingFaqSeeds.entries()) {
    const legacyFaq = legacyPricingFaqSeeds[ordering];
    const priorHeading = [
      undefined,
      "How much do I save with yearly billing?",
      undefined,
      undefined,
      "How do I start a subscription?"
    ][ordering];
    const existing = await prisma.fAQItem.findFirst({
      where: {
        questionEn: {
          in: [faq.questionEn, legacyFaq?.questionEn, priorHeading].filter(Boolean) as string[]
        }
      }
    });
    const untouchedLegacy =
      existing &&
      legacyFaq &&
      existing.questionEn === legacyFaq.questionEn &&
      existing.questionAr === legacyFaq.questionAr &&
      existing.answerEn === legacyFaq.answerEn &&
      existing.answerAr === legacyFaq.answerAr;
    if (untouchedLegacy) {
      await prisma.fAQItem.update({
        where: { id: existing.id },
        data: {
          ...faq,
          categoryId,
          categoryKey: "pricing",
          ordering,
          status: "PUBLISHED"
        }
      });
    } else if (existing) {
      if (!existing.categoryId) {
        await prisma.fAQItem.update({
          where: { id: existing.id },
          data: { categoryId, categoryKey: "pricing" }
        });
      }
    } else {
      await prisma.fAQItem.create({
        data: {
          ...faq,
          categoryId,
          categoryKey: "pricing",
          showOnHome: false,
          ordering,
          status: "PUBLISHED"
        }
      });
    }
  }
}

async function seedRequestTypes(): Promise<void> {
  const requestTypes = [
    ["general_inquiry", "استفسار عام", "General Inquiry"],
    ["demo_request", "طلب تجربة", "Demo Request"],
    ["technical_support", "دعم فني", "Technical Support"],
    ["sales_inquiry", "استفسار مبيعات", "Sales Inquiry"],
    ["pricing_quote", "طلب عرض سعر", "Pricing Quote Request"]
  ] as const;

  for (const [key, labelAr, labelEn] of requestTypes) {
    await prisma.requestType.upsert({
      where: { key },
      update: { labelAr, labelEn, isActive: true },
      create: {
        key,
        labelAr,
        labelEn,
        isActive: true,
        ordering: requestTypes.findIndex((requestType) => requestType[0] === key)
      }
    });
  }
}

async function seedNavigationAndFooter(
  pages: Map<string, Page>,
  publicDesignMediaIds: Record<string, string>
): Promise<void> {
  await prisma.navigationItem.deleteMany({
    where: {
      createdById: null,
      labelEn: { in: [...retiredPublicFeatureNavigationLabels] }
    }
  });
  await prisma.navigationItem.deleteMany({
    where: {
      labelEn: {
        in: ["Home", "About", "Features", "Pricing", "Blogs", "Onboarding", "FAQs", "Contact"]
      }
    }
  });

  const navigation = [
    ["Home", "الرئيسية", pages.get("home"), "/"],
    ["About", "من نحن", pages.get("about-us"), "/about-us"],
    ["Features", "المميزات", pages.get("features"), "/features"],
    ["Pricing", "الأسعار", pages.get("pricing"), "/pricing"],
    ["Blogs", "المدونة", pages.get("blogs"), "/blogs"],
    ["Onboarding", "التعريف", pages.get("onboarding"), "/onboarding"],
    ["FAQs", "الأسئلة الشائعة", pages.get("faqs"), "/faqs"],
    ["Contact", "تواصل معنا", pages.get("contact-us"), "/contact-us"]
  ] as const;

  const navigationByLabel = new Map<string, { id: string }>();
  for (const [labelEn, labelAr, page, url] of navigation) {
    const item = await prisma.navigationItem.create({
      data: {
        labelAr,
        labelEn,
        pageId: page?.id,
        url,
        ordering: navigation.findIndex((item) => item[0] === labelEn),
        visibleInAr: true,
        visibleInEn: true,
        metadata:
          labelEn === "Features"
            ? buildPublicFeaturesNavigationMetadata(publicDesignMediaIds["home-mobile-showcase"])
            : { version: 1, presentation: "default" }
      }
    });
    navigationByLabel.set(labelEn, item);
  }

  const featureNavigation = navigationByLabel.get("Features");
  if (!featureNavigation) throw new Error("Features navigation was not seeded.");
  for (const feature of buildPublicFeatureNavigationSeeds(pages)) {
    const item = await prisma.navigationItem.create({
      data: {
        ...feature,
        parentId: featureNavigation.id,
        metadata: {
          ...feature.metadata,
          iconMediaId: publicDesignMediaIds["brand-logo-mark"]
        }
      }
    });
    navigationByLabel.set(feature.labelEn, item);
  }

  await prisma.footerSection.deleteMany({
    where: {
      titleEn: { in: ["Local Brand Placeholder", "Taskedin Footer", "Navigation", "Policies"] }
    }
  });

  const structuredFooter = {
    version: 1,
    brandDescription: {
      ar: "Taskedin منصة عربية ذكية لإدارة الأعمال، متاحة عبر الجوال والويب.",
      en: "Taskedin is a smart Arabic business management platform, accessible through mobile and web."
    },
    navigationGroups: buildPublicFooterNavigationGroups(navigationByLabel),
    policyGroups: [],
    contactValues: [],
    socialLinks: [
      {
        id: "footer-linkedin",
        label: { ar: "لينكدإن", en: "LinkedIn" },
        externalLinkKey: "linkedin"
      },
      {
        id: "footer-instagram",
        label: { ar: "إنستغرام", en: "Instagram" },
        externalLinkKey: "instagram"
      },
      {
        id: "footer-tiktok",
        label: { ar: "تيك توك", en: "TikTok" },
        externalLinkKey: "tiktok"
      },
      {
        id: "footer-facebook",
        label: { ar: "فيسبوك", en: "Facebook" },
        externalLinkKey: "facebook"
      }
    ],
    platformLinks: [
      {
        id: "footer-google-play",
        label: { ar: "Google Play", en: "Google Play" },
        externalLinkKey: "google_play"
      },
      {
        id: "footer-app-store",
        label: { ar: "App Store", en: "App Store" },
        externalLinkKey: "app_store"
      },
      {
        id: "footer-platforms",
        label: { ar: "منصاتنا", en: "Our Platforms" },
        externalLinkKey: "our_platforms"
      }
    ]
  };

  await prisma.footerSection.create({
    data: {
      titleAr: "تذييل Taskedin",
      titleEn: "Taskedin Footer",
      contentAr: structuredFooter,
      contentEn: structuredFooter,
      ordering: 0
    }
  });
  await prisma.footerSection.create({
    data: {
      titleAr: "السياسات",
      titleEn: "Policies",
      contentAr: {
        placement: "policy",
        links: [
          { label: "سياسة الخصوصية", url: "/privacy-policy" },
          { label: "الشروط والأحكام", url: "/terms-and-conditions" },
          { label: "سياسة الاسترجاع", url: "/returns-policy" }
        ]
      },
      contentEn: {
        placement: "policy",
        links: [
          { label: "Privacy Policy", url: "/privacy-policy" },
          { label: "Terms of Service", url: "/terms-and-conditions" },
          { label: "Returns Policy", url: "/returns-policy" }
        ]
      },
      ordering: 1
    }
  });
}

function jsonObject(value: Prisma.JsonValue | null): Prisma.JsonObject {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Prisma.JsonObject)
    : {};
}

async function syncPublicFeatureNavigation(
  pages: ReadonlyMap<string, Page>,
  publicDesignMediaIds: Readonly<Record<string, string>>
): Promise<Map<string, { id: string }>> {
  const featuresPage = pages.get("features");
  if (!featuresPage) throw new Error("Missing Features Page for navigation seed.");
  const parent = await prisma.navigationItem.findFirst({
    where: {
      parentId: null,
      OR: [{ pageId: featuresPage.id }, { labelEn: "Features" }]
    }
  });
  if (!parent) throw new Error("Features navigation was not seeded.");

  if (parent.createdById === null) {
    const metadata = jsonObject(parent.metadata);
    const existingFeaturedMediaId =
      typeof metadata.featuredMediaId === "string" ? metadata.featuredMediaId : undefined;
    await prisma.navigationItem.update({
      where: { id: parent.id },
      data: {
        metadata: {
          ...metadata,
          ...buildPublicFeaturesNavigationMetadata(
            existingFeaturedMediaId ?? publicDesignMediaIds["home-mobile-showcase"]
          )
        }
      }
    });
  }

  const existingChildren = await prisma.navigationItem.findMany({
    where: { parentId: parent.id }
  });
  const retiredSeedChildren = existingChildren.filter(
    (item) =>
      item.createdById === null &&
      retiredPublicFeatureNavigationLabels.includes(
        item.labelEn as (typeof retiredPublicFeatureNavigationLabels)[number]
      )
  );
  const retiredNavigationByLabel = new Map(
    retiredSeedChildren.map((item) => [item.labelEn, { id: item.id }] as const)
  );
  if (retiredSeedChildren.length > 0) {
    await prisma.navigationItem.deleteMany({
      where: { id: { in: retiredSeedChildren.map((item) => item.id) } }
    });
  }

  for (const feature of buildPublicFeatureNavigationSeeds(pages)) {
    const adminOwned = existingChildren.find(
      (item) => item.createdById !== null && item.pageId === feature.pageId
    );
    if (adminOwned) continue;
    const existing = existingChildren.find(
      (item) =>
        item.createdById === null &&
        (item.pageId === feature.pageId || item.labelEn === feature.labelEn)
    );
    const data = {
      ...feature,
      metadata: {
        ...feature.metadata,
        iconMediaId: publicDesignMediaIds["brand-logo-mark"]
      },
      parentId: parent.id
    };
    if (existing) {
      await prisma.navigationItem.update({ where: { id: existing.id }, data });
    } else {
      await prisma.navigationItem.create({ data });
    }
  }
  return retiredNavigationByLabel;
}

async function migratePublicFooterDefaults(
  retiredNavigationByLabel: ReadonlyMap<string, { id: string }> = new Map()
): Promise<void> {
  const footer = await prisma.footerSection.findFirst({
    where: { titleEn: "Taskedin Footer" }
  });
  if (!footer) return;

  const requiredNavigationLabels = publicFooterNavigationLabels;
  const navigationItems = await prisma.navigationItem.findMany({
    where: {
      labelEn: {
        in: requiredNavigationLabels
      }
    },
    select: { id: true, labelEn: true }
  });
  const navigationByLabel = new Map(
    navigationItems.flatMap((item) => (item.labelEn ? [[item.labelEn, item] as const] : []))
  );
  const navigationMigration = requiredNavigationLabels.every((label) =>
    navigationByLabel.has(label)
  )
    ? {
        legacyNavigationGroups: buildLegacyPublicFooterNavigationGroups(navigationByLabel),
        earlierNavigationGroups: buildEarlierPublicFooterNavigationGroups(navigationByLabel),
        ...(retiredNavigationByLabel.has("Smart Dashboards") &&
        retiredNavigationByLabel.has("Task Execution Tracking")
          ? {
              previousRefinedNavigationGroups: buildPreviousPublicFooterNavigationGroups(
                new Map<string, { id: string }>([
                  ...[...navigationByLabel].map(
                    ([label, item]) => [label, { id: item.id }] as const
                  ),
                  ...retiredNavigationByLabel
                ])
              )
            }
          : {}),
        refinedNavigationGroups: buildPublicFooterNavigationGroups(navigationByLabel)
      }
    : undefined;

  const contentAr = migratePublicFooterContentV2(footer.contentAr, navigationMigration);
  const contentEn = migratePublicFooterContentV2(footer.contentEn, navigationMigration);
  if (!contentAr.changed && !contentEn.changed) return;

  await prisma.footerSection.update({
    where: { id: footer.id },
    data: {
      ...(contentAr.changed ? { contentAr: contentAr.value as Prisma.InputJsonValue } : {}),
      ...(contentEn.changed ? { contentEn: contentEn.value as Prisma.InputJsonValue } : {})
    }
  });
}

async function seedMediaPlaceholders(): Promise<void> {
  const media = [
    [
      "local-company-profile-placeholder.pdf",
      "PDF",
      "application/pdf",
      "local/company-profile-placeholder.pdf"
    ],
    ["local-og-placeholder.svg", "OG_IMAGE", "image/svg+xml", "local/og-placeholder.svg"],
    ["local-logo-placeholder.svg", "LOGO", "image/svg+xml", "local/logo-placeholder.svg"]
  ] as const;

  for (const [fileName, category, mimeType, storageKey] of media) {
    await prisma.mediaFile.upsert({
      where: { storageKey },
      update: {},
      create: {
        storageProvider: "LOCAL_PLACEHOLDER",
        bucket: "local-placeholder",
        storageKey,
        fileName,
        publicUrl: null,
        mimeType,
        fileSize: 0,
        category,
        altTextAr: "ملف محلي تجريبي",
        altTextEn: "Local development placeholder media",
        metadata: { localPlaceholder: true, note: localNote }
      }
    });
    // Old seed rows advertised URLs without storing any file bytes.
    await prisma.mediaFile.updateMany({
      where: {
        storageKey,
        storageProvider: "LOCAL_PLACEHOLDER",
        bucket: "local-placeholder",
        publicUrl: `/${storageKey}`,
        fileSize: 1,
        deletedAt: null
      },
      data: { publicUrl: null, fileSize: 0 }
    });
  }
}

async function seedPublicRedirect(): Promise<void> {
  const existing = await prisma.publicRedirect.findFirst({
    where: { sourcePath: "/old-local-page" }
  });
  const data = {
    sourcePath: "/old-local-page",
    targetPath: "/about-us",
    statusCode: 301,
    language: null,
    active: true
  };
  if (existing) {
    return;
  } else {
    await prisma.publicRedirect.create({ data });
  }
}

async function seedStaffUser(options: {
  email?: string;
  password?: string;
  displayName: string;
  roleKey: "super_admin" | "content_editor";
  label: string;
}): Promise<void> {
  const { email, password } = options;

  if (!email || !password) {
    console.log(`Skipped ${options.label}: seed email/password env values are not set.`);
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = await argon2.hash(password);
  const role = await prisma.role.findUniqueOrThrow({ where: { key: options.roleKey } });
  await prisma.staffUser.upsert({
    where: { email: normalizedEmail },
    update: {},
    create: {
      email: normalizedEmail,
      displayName: options.displayName,
      passwordHash,
      status: "ACTIVE",
      roleId: role.id
    }
  });
}

async function seedStaffUsers(): Promise<void> {
  await seedStaffUser({
    email: process.env.SEED_SUPER_ADMIN_EMAIL,
    password: process.env.SEED_SUPER_ADMIN_PASSWORD,
    displayName: "Local Super Admin",
    roleKey: "super_admin",
    label: "Super Admin"
  });
  await seedStaffUser({
    email: process.env.SEED_CONTENT_EDITOR_EMAIL,
    password: process.env.SEED_CONTENT_EDITOR_PASSWORD,
    displayName: "Local Content Editor",
    roleKey: "content_editor",
    label: "Content Editor"
  });
}

async function main(): Promise<void> {
  const initializeManagedContent = !(await prisma.siteSettings.findUnique({
    where: { singletonKey: "site" },
    select: { id: true }
  }));
  await syncPermissionsAndRoles(prisma, initializeManagedContent);
  await seedSettings();
  await seedExternalLinks();
  await syncRendererCatalog(prisma);
  await syncTemplateMetadata(prisma);
  await syncBlockCatalog(prisma, initialBlockSeedSources());
  seedBlockDefinitionIds = new Map(
    (await prisma.blockDefinition.findMany({ select: { id: true, key: true } })).map((block) => [
      block.key,
      block.id
    ])
  );
  await seedMediaPlaceholders();
  const publicDesignMediaIds = await seedPublicDesignMedia();
  if (initializeManagedContent) {
    await seedPublicPresentationSettings(publicDesignMediaIds);
  }
  const pages = await seedStarterPages();
  const featureCategoryIds = await seedFeatureCategories();
  await seedPublicFeatureCatalogue(pages, featureCategoryIds, publicDesignMediaIds);
  const blogTaxonomy = await seedBlogTaxonomy();
  const onboardingCategoryIds = await seedOnboardingCategories();
  const faqCategoryIds = await seedFaqCategories();
  await seedPageWidgets(pages, publicDesignMediaIds, initializeManagedContent, featureCategoryIds);
  await migratePublicHomeFeatureLinks(pages.get("home"));
  await migratePublicHomeRefinementBlockDefaults(publicDesignMediaIds);
  const blockSources = await loadBlockSeedSources(prisma);
  await syncBlockCatalog(prisma, blockSources, undefined, initializeManagedContent);
  await syncTemplateCatalog(prisma, blockSources, { pages, mediaIds: publicDesignMediaIds });
  await migratePublicAboutExperienceDefaults(publicDesignMediaIds);
  await migratePublicPricingCompositionDefaults(publicDesignMediaIds);
  await syncCompositionLineage(prisma);
  if (initializeManagedContent) {
    await seedCollections(
      pages,
      publicDesignMediaIds,
      blogTaxonomy.categoryIds,
      blogTaxonomy.tagIds
    );
    await seedRequestTypes();
    await seedNavigationAndFooter(pages, publicDesignMediaIds);
  }
  const retiredFeatureNavigation = await syncPublicFeatureNavigation(pages, publicDesignMediaIds);
  await migratePublicFooterDefaults(retiredFeatureNavigation);
  await seedPublicBlogContent(
    pages,
    publicDesignMediaIds,
    blogTaxonomy.categoryIds,
    blogTaxonomy.tagIds
  );
  await migratePublicHomeBlogListing(pages.get("home"), pages);
  await seedPublicOnboardingContent(onboardingCategoryIds);
  await seedPublicFaqContent(pages, faqCategoryIds);
  await seedPricing(faqCategoryIds);
  await seedPublicRedirect();
  await seedStaffUsers();
  console.log(`Taskedin seed completed. Run id: ${randomUUID()}`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
