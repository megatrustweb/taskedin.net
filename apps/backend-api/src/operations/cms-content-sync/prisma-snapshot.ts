import type { PrismaClient } from "@taskedin/database/client";

type SnapshotRow = Record<string, unknown> & { id: string };
type KeyedSnapshotRow = SnapshotRow & { key: string };

export interface ContentSyncSnapshot {
  widgetDefinitions: Array<KeyedSnapshotRow>;
  blockDefinitions: Array<KeyedSnapshotRow & { widgetDefinitionId: string }>;
  templates: Array<KeyedSnapshotRow>;
  templateSections: Array<SnapshotRow & { templateId: string; ordering: number }>;
  pages: Array<
    SnapshotRow & {
      purpose: string;
      slugEn: string;
      parentId: string | null;
      sourceTemplateId: string;
    }
  >;
  pageWidgets: Array<SnapshotRow & { pageId: string; ordering: number }>;
  popupCampaigns: Array<SnapshotRow & { targetPageIds: string[] }>;
  mediaFiles: Array<SnapshotRow & { storageKey: string; fileSize: number }>;
  externalLinks: Array<KeyedSnapshotRow>;
  faqCategories: Array<KeyedSnapshotRow>;
  faqItems: Array<
    SnapshotRow & {
      categoryId: string | null;
      categoryKey: string | null;
      ordering: number;
      questionEn: string;
      questionAr: string;
    }
  >;
  onboardingCategories: Array<KeyedSnapshotRow>;
  onboardingVideos: Array<
    SnapshotRow & {
      categoryId: string | null;
      ordering: number;
      titleEn: string;
      titleAr: string;
    }
  >;
  features: Array<SnapshotRow & { pageId: string }>;
  featureCategories: Array<SnapshotRow & { slugEn: string; slugAr: string }>;
  blogCategories: Array<SnapshotRow & { slugEn: string; slugAr: string }>;
  blogTags: Array<SnapshotRow & { slugEn: string; slugAr: string }>;
  blogPosts: Array<SnapshotRow & { pageId: string | null; slugEn: string; slugAr: string }>;
  pricingPlans: Array<KeyedSnapshotRow>;
  pricingModules: Array<SnapshotRow & { ordering: number; nameEn: string; nameAr: string }>;
  pricingRows: Array<SnapshotRow & { ordering: number; labelEn: string; labelAr: string }>;
}

const widgetSelect = {
  id: true,
  key: true,
  nameAr: true,
  nameEn: true,
  category: true,
  description: true,
  schema: true,
  defaultConfig: true,
  status: true,
  createdAt: true,
  updatedAt: true
} as const;

const blockSelect = {
  id: true,
  key: true,
  nameAr: true,
  nameEn: true,
  descriptionAr: true,
  descriptionEn: true,
  category: true,
  styleKey: true,
  widgetDefinitionId: true,
  defaultContentAr: true,
  defaultContentEn: true,
  defaultConfig: true,
  status: true,
  catalogRevision: true,
  schemaVersion: true,
  version: true,
  createdById: true,
  updatedById: true,
  createdAt: true,
  updatedAt: true
} as const;

const templateSelect = {
  id: true,
  key: true,
  nameAr: true,
  nameEn: true,
  descriptionAr: true,
  descriptionEn: true,
  purpose: true,
  isSystem: true,
  status: true,
  revision: true,
  version: true,
  createdById: true,
  updatedById: true,
  createdAt: true,
  updatedAt: true
} as const;

const templateSectionSelect = {
  id: true,
  templateId: true,
  blockDefinitionId: true,
  contentAr: true,
  contentEn: true,
  config: true,
  ordering: true,
  status: true,
  isRequired: true,
  version: true,
  createdById: true,
  updatedById: true,
  createdAt: true,
  updatedAt: true
} as const;

const pageSelect = {
  id: true,
  titleAr: true,
  titleEn: true,
  slugAr: true,
  slugEn: true,
  purpose: true,
  sourceTemplateId: true,
  sourceTemplateRevision: true,
  compositionMode: true,
  version: true,
  parentId: true,
  status: true,
  contentFlags: true,
  seoJson: true,
  ogJson: true,
  canonicalUrlAr: true,
  canonicalUrlEn: true,
  indexable: true,
  ordering: true,
  publishedAt: true,
  scheduledAt: true,
  createdById: true,
  updatedById: true,
  createdAt: true,
  updatedAt: true
} as const;

const pageWidgetSelect = {
  id: true,
  pageId: true,
  widgetDefinitionId: true,
  blockDefinitionId: true,
  sourceTemplateId: true,
  sourceTemplateSectionId: true,
  contentAr: true,
  contentEn: true,
  config: true,
  ordering: true,
  status: true,
  version: true,
  createdById: true,
  updatedById: true,
  createdAt: true,
  updatedAt: true
} as const;

const popupCampaignSelect = {
  id: true,
  nameAr: true,
  nameEn: true,
  kind: true,
  status: true,
  targetMode: true,
  priority: true,
  delayMs: true,
  contentAr: true,
  contentEn: true,
  config: true,
  sharedMediaId: true,
  mediaIdAr: true,
  mediaIdEn: true,
  publicRevision: true,
  version: true,
  activatedAt: true,
  createdById: true,
  updatedById: true,
  createdAt: true,
  updatedAt: true,
  targetPages: { select: { pageId: true }, orderBy: { pageId: "asc" } }
} as const;

const mediaSelect = {
  id: true,
  storageProvider: true,
  bucket: true,
  storageKey: true,
  fileName: true,
  publicUrl: true,
  mimeType: true,
  fileSize: true,
  width: true,
  height: true,
  category: true,
  folderId: true,
  altTextAr: true,
  altTextEn: true,
  titleAr: true,
  titleEn: true,
  captionAr: true,
  captionEn: true,
  descriptionAr: true,
  descriptionEn: true,
  metadata: true,
  uploadedById: true,
  createdById: true,
  updatedById: true,
  deletedAt: true,
  createdAt: true,
  updatedAt: true
} as const;

export const loadSourceSnapshot = async (prisma: PrismaClient): Promise<ContentSyncSnapshot> => {
  const [
    widgetDefinitions,
    blockDefinitions,
    templates,
    templateSections,
    pages,
    pageWidgets,
    popupCampaignRows,
    mediaFiles,
    externalLinks,
    faqCategories,
    faqItems,
    onboardingCategories,
    onboardingVideos,
    features,
    featureCategories,
    blogCategories,
    blogTags,
    blogPosts,
    pricingPlans,
    pricingModules,
    pricingRows
  ] = await Promise.all([
    prisma.widgetDefinition.findMany({ select: widgetSelect, orderBy: { key: "asc" } }),
    prisma.blockDefinition.findMany({ select: blockSelect, orderBy: { key: "asc" } }),
    prisma.template.findMany({ select: templateSelect, orderBy: { key: "asc" } }),
    prisma.templateSection.findMany({
      select: templateSectionSelect,
      orderBy: [{ templateId: "asc" }, { ordering: "asc" }]
    }),
    prisma.page.findMany({
      select: pageSelect,
      orderBy: [{ parentId: "asc" }, { ordering: "asc" }, { slugEn: "asc" }]
    }),
    prisma.pageWidget.findMany({
      select: pageWidgetSelect,
      orderBy: [{ pageId: "asc" }, { ordering: "asc" }]
    }),
    prisma.popupCampaign.findMany({ select: popupCampaignSelect, orderBy: { id: "asc" } }),
    prisma.mediaFile.findMany({ select: mediaSelect, orderBy: { storageKey: "asc" } }),
    prisma.externalLink.findMany({ select: { id: true, key: true }, orderBy: { key: "asc" } }),
    prisma.fAQCategory.findMany({ select: { id: true, key: true }, orderBy: { key: "asc" } }),
    prisma.fAQItem.findMany({
      select: {
        id: true,
        categoryId: true,
        categoryKey: true,
        ordering: true,
        questionEn: true,
        questionAr: true
      },
      orderBy: [{ ordering: "asc" }, { id: "asc" }]
    }),
    prisma.onboardingCategory.findMany({
      select: { id: true, key: true },
      orderBy: { key: "asc" }
    }),
    prisma.onboardingVideo.findMany({
      select: { id: true, categoryId: true, ordering: true, titleEn: true, titleAr: true },
      orderBy: [{ ordering: "asc" }, { id: "asc" }]
    }),
    prisma.feature.findMany({ select: { id: true, pageId: true }, orderBy: { id: "asc" } }),
    prisma.featureCategory.findMany({
      select: { id: true, slugEn: true, slugAr: true },
      orderBy: { slugEn: "asc" }
    }),
    prisma.blogCategory.findMany({
      select: { id: true, slugEn: true, slugAr: true },
      orderBy: { slugEn: "asc" }
    }),
    prisma.blogTag.findMany({
      select: { id: true, slugEn: true, slugAr: true },
      orderBy: { slugEn: "asc" }
    }),
    prisma.blogPost.findMany({
      select: { id: true, pageId: true, slugEn: true, slugAr: true },
      orderBy: { id: "asc" }
    }),
    prisma.pricingPlan.findMany({ select: { id: true, key: true }, orderBy: { key: "asc" } }),
    prisma.pricingModule.findMany({
      select: { id: true, ordering: true, nameEn: true, nameAr: true },
      orderBy: [{ ordering: "asc" }, { id: "asc" }]
    }),
    prisma.pricingComparisonRow.findMany({
      select: { id: true, ordering: true, labelEn: true, labelAr: true },
      orderBy: [{ ordering: "asc" }, { id: "asc" }]
    })
  ]);
  const popupCampaigns = popupCampaignRows.map(({ targetPages, ...row }) => ({
    ...row,
    targetPageIds: targetPages.map(({ pageId }) => pageId)
  }));
  return {
    widgetDefinitions,
    blockDefinitions,
    templates,
    templateSections,
    pages,
    pageWidgets,
    popupCampaigns,
    mediaFiles,
    externalLinks,
    faqCategories,
    faqItems,
    onboardingCategories,
    onboardingVideos,
    features,
    featureCategories,
    blogCategories,
    blogTags,
    blogPosts,
    pricingPlans,
    pricingModules,
    pricingRows
  } as ContentSyncSnapshot;
};
