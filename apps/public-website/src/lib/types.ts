import type {
  MaintenanceBlockConfig,
  SiteSeo,
  SiteAnalyticsMode,
  AnalyticsEventGroup,
  PublicHeaderConfig,
  PagePurpose,
  PublicCtaRoute,
  PublicFaqItem as SharedPublicFaqItem,
  PublicFeatureIconKey,
  PublicMedia,
  PublicNavigationMetadata,
  PublicPageTreeEntry as SharedPublicPageTreeEntry,
  PublicPopupCampaign,
  PublicOnboardingCategory as SharedPublicOnboardingCategory,
  PublicOnboardingResponse as SharedPublicOnboardingResponse,
  PublicOnboardingTutorial as SharedPublicOnboardingTutorial,
  PublicPricingPlan as SharedPublicPricingPlan,
  PublicPricingResponse as SharedPublicPricingResponse,
  PublicThemeConfig
} from "@taskedin/shared-types-validation";

export type SupportedLanguage = "ar" | "en";
export type DefaultLanguage = SupportedLanguage;
export type PublicPageTreeEntry = SharedPublicPageTreeEntry;
export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };
export type JsonObject = { [key: string]: JsonValue };

export interface PublicSiteSettings {
  visitorNotice?: "maintenance" | null;
  maintenanceBlock?: MaintenanceBlockConfig;
  seo?: SiteSeo;
  analyticsMode?: SiteAnalyticsMode;
  analyticsEvents?: AnalyticsEventGroup[];
  landingPageId?: string | null;
  defaultLanguage?: "AR" | "EN";
  publicPageLoaderEnabled?: boolean;
  siteUrl?: string | null;
  robotsTxt?: string | null;
  sitemapEnabled?: boolean | null;
  ga4MeasurementId?: string | null;
  gtmContainerId?: string | null;
}

export interface PublicBranding {
  brandNameAr?: string | null;
  brandNameEn?: string | null;
  brandShortDescriptionAr?: string | null;
  brandShortDescriptionEn?: string | null;
  primaryLogoMediaId?: string | null;
  secondaryLogoMediaId?: string | null;
  lightLogoMediaId?: string | null;
  darkLogoMediaId?: string | null;
  faviconMediaId?: string | null;
  appIconMediaId?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  accentColor?: string | null;
  backgroundColor?: string | null;
  textColor?: string | null;
  fontFamily?: string | null;
  buttonRadius?: string | null;
  uiRadiusToken?: string | null;
  footerDescriptionAr?: string | null;
  footerDescriptionEn?: string | null;
  defaultSeoDescription?: string | null;
  defaultOgImageMediaId?: string | null;
  companyProfileMediaId?: string | null;
  brandAssetAltTextAr?: string | null;
  brandAssetAltTextEn?: string | null;
  contactDisplayValues?: JsonValue;
}

export interface PublicExternalLink {
  id: string;
  isActive?: boolean | null;
  key: string;
  labelAr?: string | null;
  labelEn?: string | null;
  url?: string | null;
  openInNewTab?: boolean | null;
  visibleInAr?: boolean | null;
  visibleInEn?: boolean | null;
  ordering?: number | null;
}

export interface PublicNavigationItem {
  featureIconKey?: PublicFeatureIconKey;
  id: string;
  labelAr: string;
  labelEn: string;
  url?: string | null;
  urlAr?: string | null;
  urlEn?: string | null;
  pageId?: string | null;
  externalLinkId?: string | null;
  parentId?: string | null;
  visibleInAr?: boolean | null;
  visibleInEn?: boolean | null;
  ordering?: number | null;
  metadata: PublicNavigationMetadata;
  children: PublicNavigationItem[];
}

export interface PublicFooterSection {
  id: string;
  titleAr?: string | null;
  titleEn?: string | null;
  contentAr: JsonValue;
  contentEn: JsonValue;
  visibleInAr?: boolean | null;
  visibleInEn?: boolean | null;
  ordering?: number | null;
}

export interface PublicTemplate {
  key: string;
  nameAr?: string;
  nameEn?: string;
}

export interface PublicWidgetDefinition {
  id: string;
  key: string;
  nameAr: string;
  nameEn: string;
}

export interface PublicPageWidget {
  id: string;
  contentAr: JsonValue;
  contentEn: JsonValue;
  config?: JsonValue;
  ordering: number;
  status?: "DRAFT" | "ACTIVE" | "ARCHIVED";
  widgetDefinition?: PublicWidgetDefinition;
}

export interface CustomCodePreviewRuntime {
  executeJavaScript: boolean;
  instanceToken: string;
}

export interface PublicValidationIssue {
  section: "theme" | "header" | "navigation";
  code: "invalid_persisted_config";
}

export interface PublicPage {
  id: string;
  /** Attached to an authenticated page preview only. */
  blogPost?: PublicBlogPost | null;
  purpose?: PagePurpose;
  titleAr: string;
  titleEn: string;
  slugAr: string;
  slugEn: string;
  parentId?: string | null;
  seoJson?: JsonValue;
  ogJson?: JsonValue;
  canonicalUrlAr?: string | null;
  canonicalUrlEn?: string | null;
  indexable?: boolean;
  publishedAt?: string | null;
  updatedAt?: string | null;
  template?: PublicTemplate;
  parent?: PublicPage | null;
  children?: PublicPage[];
  widgets?: PublicPageWidget[];
}

export interface PublicBootstrap {
  captcha?: PublicCaptchaConfig | null;
  contactPageId?: string | null;
  siteSettings?: PublicSiteSettings | null;
  defaultLanguage: SupportedLanguage;
  branding?: PublicBranding | null;
  theme: PublicThemeConfig;
  header: PublicHeaderConfig;
  routeCatalogue: PublicCtaRoute[];
  media: PublicMedia[];
  externalLinks: PublicExternalLink[];
  navigation: PublicNavigationItem[];
  footer: PublicFooterSection[];
  validationIssues: PublicValidationIssue[];
}

export type PublicCaptchaConfig =
  | { provider: "unavailable" }
  | {
      action: string;
      provider: "turnstile";
      siteKey: string;
    };

export interface PublicPageResponse extends PublicBootstrap {
  language: SupportedLanguage;
  page: PublicPage & { purpose: PagePurpose };
  popup: PublicPopupCampaign | null;
  popups?: readonly PublicPopupCampaign[];
}

export interface PublicRedirect {
  id: string;
  sourcePath: string;
  targetPath: string;
  statusCode: 301 | 302;
  language?: "AR" | "EN" | null;
}

export interface PublicRequestType {
  id: string;
  key: string;
  labelAr: string;
  labelEn: string;
}

type PublicFaqCore = Pick<
  SharedPublicFaqItem,
  "id" | "questionAr" | "questionEn" | "answerAr" | "answerEn"
>;

export type PublicFaqItem = PublicFaqCore & Partial<Omit<SharedPublicFaqItem, keyof PublicFaqCore>>;

export interface PublicBlogPost {
  id: string;
  pageId?: string | null;
  titleAr: string;
  titleEn: string;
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
  isFeatured?: boolean;
  featuredOrder?: number;
  slugAr: string;
  slugEn: string;
  indexable?: boolean;
  seoJson?: JsonValue;
  ogJson?: JsonValue;
  canonicalUrlAr?: string | null;
  canonicalUrlEn?: string | null;
  updatedAt?: string | null;
  publishedAt?: string | null;
  page?: PublicPage | null;
  category?: PublicBlogFacet | null;
  tags?: Array<{
    tag: PublicBlogFacet;
  }>;
}

export interface PublicBlogFacet {
  id: string;
  nameAr: string;
  nameEn: string;
  slugAr: string;
  slugEn: string;
  ordering?: number;
}

export interface PublicBlogPagination {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface PublicBlogQuery {
  q: string;
  category: string;
  tag: string;
}

export interface PublicFeatureCategory {
  imageMediaId?: string | null;
  iconMediaId?: string | null;
  iconKey?: string;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  id: string;
  nameAr: string;
  nameEn: string;
  slugAr: string;
  slugEn: string;
}

export interface PublicFeature {
  id: string;
  pageId: string;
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
  cardPresentations?: {
    id: string;
    preset: string;
    contentAr: JsonObject;
    contentEn: JsonObject;
  }[];
  category: PublicFeatureCategory | null;
  page: PublicPage;
}

export type PublicPricingPlan = SharedPublicPricingPlan;
export type PublicPricingResponse = SharedPublicPricingResponse;
export type PublicOnboardingCategory = SharedPublicOnboardingCategory;
export type PublicOnboardingTutorial = SharedPublicOnboardingTutorial;
export type PublicOnboardingResponse = SharedPublicOnboardingResponse;

export interface PublicCollectionEnvelope<T> {
  items: T[];
  media: PublicMedia[];
}

export interface PublicFeatureEnvelope extends PublicCollectionEnvelope<PublicFeature> {
  indexPage?: PublicPage | null;
  categories: PublicFeatureCategory[];
}

export interface PublicBlogEnvelope extends PublicCollectionEnvelope<PublicBlogPost> {
  featuredItems: PublicBlogPost[];
  relatedItems?: PublicBlogPost[];
  categories: PublicBlogFacet[];
  tags: PublicBlogFacet[];
  pagination: PublicBlogPagination;
  query: PublicBlogQuery;
}

export interface PublicCollections {
  featureIndexPage?: PublicPage;
  selectedFeatureCategoryId?: string;
  features: PublicFeature[];
  featureCategories: PublicFeatureCategory[];
  blogPosts: PublicBlogPost[];
  blogListing?: PublicBlogEnvelope;
  faqs: PublicFaqItem[];
  onboarding: PublicOnboardingResponse;
  pricing: PublicPricingResponse;
  requestTypes: PublicRequestType[];
  media: PublicMedia[];
}
