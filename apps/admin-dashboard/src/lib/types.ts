import type {
  MaintenanceBlockConfig,
  SiteSeo,
  SiteAnalyticsMode,
  AnalyticsEventGroup,
  AppDownloadMetricsResponse as SharedAppDownloadMetricsResponse,
  AuthenticatedStaff as SharedAuthenticatedStaff,
  LoginResponse as SharedLoginResponse,
  PublicMedia,
  PricingType,
  PublicFeatureIconKey,
  RoleSummary as SharedRoleSummary
} from "@taskedin/shared-types-validation";
import type { PageCompositionMode, PagePurpose } from "../features/page-builder/types";
import type { BlockIconKey } from "@taskedin/shared-types-validation/block-icons";

export type Language = "ar" | "en";
export type PageStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type WidgetStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";
export type LinkStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";
export type RequestStatus = "NEW" | "IN_PROGRESS" | "RESOLVED";

export type RoleSummary = SharedRoleSummary;
export type AuthenticatedStaff = SharedAuthenticatedStaff;
export type LoginResponse = SharedLoginResponse;
export type AppDownloadMetrics = SharedAppDownloadMetricsResponse;

export interface CmsTemplateLineage {
  id: string;
  key: string;
  nameAr: string;
  nameEn: string;
  purpose?: PagePurpose | null;
  status: WidgetStatus;
  revision?: number;
}

export interface CmsRendererReference {
  id: string;
  key: string;
  nameAr: string;
  nameEn: string;
  category: string;
  schema: JsonObject;
  status: WidgetStatus;
}

export interface CmsBlockReference {
  id: string;
  key: string;
  nameAr: string;
  nameEn: string;
  category: string;
  styleKey: string;
  rendererDefinitionId: string;
  renderer: CmsRendererReference;
}

export interface CmsPageSection {
  id: string;
  pageId: string;
  rendererDefinitionId: string;
  blockDefinitionId: string;
  sourceTemplateId?: string | null;
  sourceTemplateSectionId?: string | null;
  renderer?: CmsRendererReference;
  blockDefinition?: CmsBlockReference;
  contentAr: JsonObject;
  contentEn: JsonObject;
  config?: JsonObject | null;
  ordering: number;
  status: WidgetStatus;
  version?: number;
}

type EditorialTaxonomyName = Pick<BlogCategory, "id" | "nameAr" | "nameEn">;

export interface CmsPage {
  id: string;
  titleAr: string;
  titleEn: string;
  slugAr: string;
  slugEn: string;
  purpose: PagePurpose;
  sourceTemplateId: string;
  sourceTemplateRevision?: number | null;
  compositionMode?: PageCompositionMode;
  version?: number;
  parentId?: string | null;
  status: PageStatus;
  seoJson?: JsonObject | null;
  ogJson?: JsonObject | null;
  canonicalUrlAr?: string | null;
  canonicalUrlEn?: string | null;
  indexable: boolean;
  ordering: number;
  publishedAt?: string | null;
  scheduledAt?: string | null;
  createdAt: string;
  updatedAt: string;
  sourceTemplate?: CmsTemplateLineage;
  parent?: CmsPage | null;
  feature?: { category: EditorialTaxonomyName } | null;
  blogPost?: {
    excerptAr?: string | null;
    excerptEn?: string | null;
    coverMediaId?: string | null;
    category: EditorialTaxonomyName | null;
    tags: { tag: EditorialTaxonomyName }[];
  } | null;
  children?: CmsPage[];
  sections?: CmsPageSection[];
}

export interface CmsPagePreview {
  media: PublicMedia[];
  page: CmsPage;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: PaginationMeta;
}

export type DashboardRange = 7 | 30 | 90;
export type DashboardContentKey = "pages" | "blog" | "faqs" | "onboarding" | "pricing";
export type DashboardAttentionKey =
  | "page-drafts"
  | "blog-drafts"
  | "new-requests"
  | "failed-syncs"
  | "pricing-readiness";

export interface DashboardStatusCounts {
  total: number;
  draft: number;
  published: number;
  archived: number;
}

export interface DashboardOverview {
  generatedAt: string;
  rangeDays: DashboardRange;
  versions: {
    admin: string;
    api: string;
    public: string;
  };
  capabilities: {
    audit: boolean;
    blog: boolean;
    collections: boolean;
    forms: boolean;
    media: boolean;
    odoo: boolean;
    pages: boolean;
    pricing: boolean;
  };
  summary: {
    pages: DashboardStatusCounts | null;
    media: {
      total: number;
      images: number;
      videos: number;
      documents: number;
      other: number;
    } | null;
    requests: {
      total: number;
      new: number;
      inProgress: number;
      resolved: number;
      open: number;
    } | null;
    odoo: {
      total: number;
      pending: number;
      retrying: number;
      success: number;
      failed: number;
      successRate: number | null;
    } | null;
  };
  content: Array<DashboardStatusCounts & { key: DashboardContentKey; href: string }>;
  trend: Array<{ date: string; activity: number; requests: number }>;
  attention: Array<{
    key: DashboardAttentionKey;
    count: number;
    href: string;
    severity: "info" | "warning" | "critical";
    target?: number;
  }>;
  recentActivity: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId?: string | null;
    actorDisplayName?: string | null;
    createdAt: string;
  }>;
}

export interface SiteSettings {
  updatedAt?: string;
  seo?: SiteSeo;
  analyticsMode?: SiteAnalyticsMode;
  analyticsEvents?: AnalyticsEventGroup[];
  landingPageId?: string | null;
  robotsTxt?: string | null;
  ga4MeasurementId?: string | null;
  gtmContainerId?: string | null;
  id: string;
  defaultLanguage: "AR" | "EN";
  siteUrl?: string | null;
  adminUrl?: string | null;
  apiUrl?: string | null;
  maintenanceMode: boolean;
  maintenanceBlock?: MaintenanceBlockConfig;
  publicPageLoaderEnabled?: boolean;
  sitemapEnabled?: boolean;
}

export interface BrandingSettings {
  defaultSeoDescription?: string | null;
  footerDescriptionAr?: string | null;
  footerDescriptionEn?: string | null;
  useLocalizedDescriptions?: boolean;
  themeConfig?: unknown;
  id: string;
  updatedAt?: string;
  headerConfig?: unknown;
  brandNameAr?: string | null;
  brandNameEn?: string | null;
  brandShortDescriptionAr?: string | null;
  brandShortDescriptionEn?: string | null;
  brandSlug?: string | null;
  primaryLogoMediaId?: string | null;
  secondaryLogoMediaId?: string | null;
  lightLogoMediaId?: string | null;
  darkLogoMediaId?: string | null;
  faviconMediaId?: string | null;
  defaultOgImageMediaId?: string | null;
  companyProfileMediaId?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  accentColor?: string | null;
  backgroundColor?: string | null;
  textColor?: string | null;
  fontFamily?: string | null;
  buttonRadius?: string | null;
}

export type BrandingSnapshot = BrandingSettings & { updatedAt: string };

export type BrandingUpdate = Omit<BrandingSettings, "id" | "updatedAt"> & {
  expectedUpdatedAt?: string;
  themeConfig?: unknown;
};

export interface ExternalLink {
  updatedAt?: string;
  id: string;
  key: string;
  type: string;
  labelAr?: string | null;
  labelEn?: string | null;
  url?: string | null;
  status: LinkStatus;
  openInNewTab: boolean;
  visibleInAr: boolean;
  visibleInEn: boolean;
  ordering: number;
}

export interface MediaFile {
  id: string;
  storageProvider: string;
  storageKey: string;
  fileName: string;
  publicUrl?: string | null;
  mimeType: string;
  fileSize: number;
  width?: number | null;
  height?: number | null;
  category: string;
  fileType: "IMAGE" | "VIDEO" | "DOCUMENT";
  folderId?: string | null;
  folder?: MediaFolder | null;
  altTextAr?: string | null;
  altTextEn?: string | null;
  titleAr?: string | null;
  titleEn?: string | null;
  captionAr?: string | null;
  captionEn?: string | null;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MediaFolder {
  id: string;
  name: string;
  parentId?: string | null;
  parent?: MediaFolder | null;
  _count?: { mediaFiles: number };
  createdAt: string;
  updatedAt: string;
}

export interface MediaFoldersResponse {
  items: MediaFolder[];
  totalCount: number;
  unfiledCount: number;
}

export interface MediaUsage {
  href: string;
  id: string;
  label: string;
  type: string;
}

export interface RepeatMetadata {
  repeatCount?: number;
  lastRepeatAt?: string | null;
}

export interface FormSubmission extends RepeatMetadata {
  id: string;
  fullName: string;
  companyName?: string | null;
  email: string;
  phone?: string | null;
  country?: string | null;
  city?: string | null;
  message?: string | null;
  attachmentsJson?: JsonObject | null;
  status: RequestStatus;
  odooSyncStatus: string;
  odooSimulation?: boolean;
  requestType?: RequestType | null;
  createdAt: string;
}

export interface RequestType {
  id: string;
  updatedAt?: string;
  key: string;
  labelAr: string;
  labelEn: string;
  isActive: boolean;
  ordering: number;
}

export interface PublicRequestType {
  id: string;
  labelAr: string;
  labelEn: string;
}

export interface BlogCategory {
  id: string;
  nameAr: string;
  nameEn: string;
  slugAr: string;
  slugEn: string;
  ordering: number;
}

export type BlogTag = BlogCategory;

export interface BlogPost {
  id: string;
  pageId?: string | null;
  categoryId?: string | null;
  titleAr: string;
  titleEn: string;
  slugAr: string;
  slugEn: string;
  excerptAr?: string | null;
  excerptEn?: string | null;
  ctaLabelAr?: string | null;
  ctaLabelEn?: string | null;
  contentAr?: string | null;
  contentEn?: string | null;
  authorNameAr?: string | null;
  authorNameEn?: string | null;
  readingTimeMinutesAr?: number | null;
  readingTimeMinutesEn?: number | null;
  coverMediaId?: string | null;
  isFeatured: boolean;
  featuredOrder: number;
  status: PageStatus;
  publishedAt?: string | null;
  scheduledAt?: string | null;
  canonicalUrlAr?: string | null;
  canonicalUrlEn?: string | null;
  indexable: boolean;
  updatedAt: string;
  category?: BlogCategory | null;
  tags?: Array<{ tag: BlogTag }>;
  page?: CmsPage | null;
}

export interface FeatureCategory {
  previewMedia?: PublicMedia[];
  id: string;
  updatedAt?: string;
  imageMediaId?: string | null;
  iconMediaId?: string | null;
  iconKey?: BlockIconKey;
  nameAr: string;
  nameEn: string;
  slugAr: string;
  slugEn: string;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  ordering: number;
}

export interface FeatureMetadata {
  id: string;
  pageId: string;
  categoryId: string | null;
  nameAr?: string | null;
  nameEn?: string | null;
  imageMediaId?: string | null;
  iconMediaId?: string | null;
  summaryAr: string;
  summaryEn: string;
  ctaLabelAr?: string | null;
  ctaLabelEn?: string | null;
  iconKey: PublicFeatureIconKey;
  showOnIndex: boolean;
  updatedAt: string;
  page: CmsPage;
  category: FeatureCategory | null;
}

export interface FAQItem {
  id: string;
  categoryId?: string | null;
  categoryKey?: string | null;
  category?: FAQCategory | null;
  questionAr: string;
  questionEn: string;
  answerAr: string;
  answerEn: string;
  relatedLabelAr?: string | null;
  relatedLabelEn?: string | null;
  relatedPageId?: string | null;
  relatedExternalLinkKey?: string | null;
  relatedPage?: Pick<CmsPage, "id" | "titleAr" | "titleEn" | "slugAr" | "slugEn"> | null;
  showOnHome: boolean;
  ordering: number;
  status: PageStatus;
  updatedAt: string;
}

export interface FAQCategory {
  id: string;
  key: string;
  nameAr: string;
  nameEn: string;
  ordering: number;
  isActive: boolean;
  _count?: { items: number };
}

export interface OnboardingVideo {
  id: string;
  categoryId?: string | null;
  category?: OnboardingCategory | null;
  titleAr: string;
  titleEn: string;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  ctaLabelAr?: string | null;
  ctaLabelEn?: string | null;
  videoSourceUrl?: string | null;
  uploadedMediaId?: string | null;
  thumbnailMediaId?: string | null;
  durationSeconds?: number | null;
  isFeatured: boolean;
  ordering: number;
  status: PageStatus;
  updatedAt: string;
}

export interface OnboardingCategory {
  id: string;
  key: string;
  nameAr: string;
  nameEn: string;
  ordering: number;
  isActive: boolean;
  _count?: { videos: number };
}

export interface PricingPlan {
  pricingType: PricingType;
  quoteTitleAr?: string | null;
  quoteTitleEn?: string | null;
  quoteDescriptionAr?: string | null;
  quoteDescriptionEn?: string | null;
  quoteButtonAr?: string | null;
  quoteButtonEn?: string | null;
  quoteRequestTypeId?: string | null;
  showTrialButton: boolean;
  createdAt: string;
  id: string;
  key: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  monthlyPrice?: string | null;
  yearlyPrice?: string | null;
  monthlyPriceBeforeDiscount?: string | null;
  yearlyPriceBeforeDiscount?: string | null;
  currency?: string | null;
  isMostPopular: boolean;
  ordering: number;
  ctaLabelAr?: string | null;
  ctaLabelEn?: string | null;
  ctaExternalLinkKey?: string | null;
  featuresJson?: JsonValue;
  modules?: Array<{ pricingModule: PricingModule }>;
  status: PageStatus;
  updatedAt: string;
}

export interface PricingModule {
  createdAt: string;
  updatedAt: string;
  id: string;
  nameAr: string;
  nameEn: string;
  iconMediaId?: string | null;
  iconKey?: string | null;
  linkPageId?: string | null;
  linkUrl?: string | null;
  tooltipAr?: string | null;
  tooltipEn?: string | null;
  ordering: number;
}

export interface PricingModuleUsage {
  plans: Array<Pick<PricingPlan, "id" | "nameAr" | "nameEn">>;
  blocks: Array<{
    id: string;
    nameAr: string;
    nameEn: string;
    kind: "page" | "template" | "block";
  }>;
  usageVersion: string;
}

export interface PricingComparisonRow {
  createdAt: string;
  updatedAt: string;
  id: string;
  labelAr: string;
  labelEn: string;
  values: JsonObject;
  ordering: number;
}

export interface NavigationItem {
  id: string;
  version: number;
  metadata?: JsonObject | null;
  createdAt?: string;
  updatedAt?: string;
  labelAr: string;
  labelEn: string;
  pageId?: string | null;
  externalLinkId?: string | null;
  url?: string | null;
  parentId?: string | null;
  ordering: number;
  visibleInAr: boolean;
  visibleInEn: boolean;
}

export interface FooterSection {
  id: string;
  version: number;
  createdAt?: string;
  updatedAt?: string;
  titleAr?: string | null;
  titleEn?: string | null;
  contentAr: JsonObject;
  contentEn: JsonObject;
  ordering: number;
  visibleInAr: boolean;
  visibleInEn: boolean;
}

export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];
export interface JsonObject {
  [key: string]: JsonValue;
}

export interface ApiErrorBody {
  attemptsRemaining?: number;
  statusCode?: number;
  code?: string;
  error?: string;
  message?: string | string[];
  retryAfterSeconds?: number;
  issues?: unknown[];
  fields?: Record<string, unknown>;
}
