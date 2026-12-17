-- CreateEnum
CREATE TYPE "Language" AS ENUM ('AR', 'EN');

-- CreateEnum
CREATE TYPE "PageStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "WidgetStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('NEW', 'IN_PROGRESS', 'RESOLVED');

-- CreateEnum
CREATE TYPE "OdooSyncStatus" AS ENUM ('PENDING', 'SUCCESS', 'FAILED', 'RETRYING');

-- CreateEnum
CREATE TYPE "StaffStatus" AS ENUM ('ACTIVE', 'DISABLED');

-- CreateEnum
CREATE TYPE "PageTypeKey" AS ENUM ('HOME', 'STANDARD', 'ABOUT', 'FEATURES_INDEX', 'FEATURE_DETAIL', 'BLOG_INDEX', 'BLOG_POST', 'PRICING', 'CONTACT', 'FAQ', 'ONBOARDING', 'POLICY');

-- CreateEnum
CREATE TYPE "MediaCategory" AS ENUM ('IMAGE', 'VIDEO', 'DOCUMENT', 'PDF', 'ICON', 'LOGO', 'COMPANY_PROFILE', 'OG_IMAGE', 'OTHER', 'FAVICON');

-- CreateEnum
CREATE TYPE "StorageProvider" AS ENUM ('S3', 'LOCAL_PLACEHOLDER');

-- CreateEnum
CREATE TYPE "ExternalLinkType" AS ENUM ('FREE_TRIAL', 'SUBSCRIPTION', 'APP_SUPPORT_FORM', 'GOOGLE_PLAY', 'APP_STORE', 'OUR_PLATFORMS', 'SOCIAL', 'OTHER');

-- CreateEnum
CREATE TYPE "LinkStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "OdooTargetObject" AS ENUM ('CRM_LEAD', 'HELPDESK_TICKET');

-- CreateTable
CREATE TABLE "StaffUser" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT,
    "displayName" TEXT NOT NULL,
    "status" "StaffStatus" NOT NULL DEFAULT 'ACTIVE',
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StaffUser_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Role" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Permission" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffRole" (
    "staffUserId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffRole_pkey" PRIMARY KEY ("staffUserId","roleId")
);

-- CreateTable
CREATE TABLE "RolePermission" (
    "roleId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("roleId","permissionId")
);

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL,
    "staffUserId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "metadata" JSONB,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SiteSettings" (
    "id" TEXT NOT NULL,
    "singletonKey" TEXT NOT NULL DEFAULT 'site',
    "defaultLanguage" "Language" NOT NULL DEFAULT 'AR',
    "siteUrl" TEXT,
    "adminUrl" TEXT,
    "apiUrl" TEXT,
    "maintenanceMode" BOOLEAN NOT NULL DEFAULT false,
    "robotsTxt" TEXT,
    "sitemapEnabled" BOOLEAN NOT NULL DEFAULT true,
    "ga4MeasurementId" TEXT,
    "gtmContainerId" TEXT,
    "settingsJson" JSONB,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BrandingSettings" (
    "id" TEXT NOT NULL,
    "singletonKey" TEXT NOT NULL DEFAULT 'brand',
    "brandNameAr" TEXT,
    "brandNameEn" TEXT,
    "brandShortDescriptionAr" TEXT,
    "brandShortDescriptionEn" TEXT,
    "brandSlug" TEXT,
    "primaryLogoMediaId" TEXT,
    "secondaryLogoMediaId" TEXT,
    "lightLogoMediaId" TEXT,
    "darkLogoMediaId" TEXT,
    "faviconMediaId" TEXT,
    "appIconMediaId" TEXT,
    "primaryColor" TEXT,
    "secondaryColor" TEXT,
    "accentColor" TEXT,
    "backgroundColor" TEXT,
    "textColor" TEXT,
    "gradientValues" JSONB,
    "fontFamily" TEXT,
    "fontFamilySettings" JSONB,
    "buttonRadius" TEXT,
    "uiRadiusToken" TEXT,
    "defaultOgImageMediaId" TEXT,
    "defaultSeoTitlePattern" TEXT,
    "defaultSeoDescription" TEXT,
    "contactDisplayValues" JSONB,
    "footerDescriptionAr" TEXT,
    "footerDescriptionEn" TEXT,
    "companyProfileMediaId" TEXT,
    "brandAssetAltTextAr" TEXT,
    "brandAssetAltTextEn" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BrandingSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExternalLink" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "type" "ExternalLinkType" NOT NULL,
    "labelAr" TEXT,
    "labelEn" TEXT,
    "url" TEXT,
    "status" "LinkStatus" NOT NULL DEFAULT 'DRAFT',
    "openInNewTab" BOOLEAN NOT NULL DEFAULT true,
    "visibleInAr" BOOLEAN NOT NULL DEFAULT true,
    "visibleInEn" BOOLEAN NOT NULL DEFAULT true,
    "ordering" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExternalLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PublicRedirect" (
    "id" TEXT NOT NULL,
    "sourcePath" TEXT NOT NULL,
    "targetPath" TEXT NOT NULL,
    "statusCode" INTEGER NOT NULL DEFAULT 301,
    "language" "Language",
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PublicRedirect_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MediaFile" (
    "id" TEXT NOT NULL,
    "storageProvider" "StorageProvider" NOT NULL DEFAULT 'S3',
    "bucket" TEXT,
    "storageKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "publicUrl" TEXT,
    "mimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "category" "MediaCategory" NOT NULL,
    "altTextAr" TEXT,
    "altTextEn" TEXT,
    "metadata" JSONB,
    "uploadedById" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MediaFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PageType" (
    "id" TEXT NOT NULL,
    "key" "PageTypeKey" NOT NULL,
    "labelAr" TEXT NOT NULL,
    "labelEn" TEXT NOT NULL,
    "description" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PageType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Template" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "pageTypeId" TEXT NOT NULL,
    "layoutConfig" JSONB,
    "allowedWidgets" JSONB,
    "requiredWidgets" JSONB,
    "defaultWidgets" JSONB,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "status" "WidgetStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WidgetDefinition" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "schema" JSONB NOT NULL,
    "defaultConfig" JSONB,
    "allowedPageTypes" JSONB,
    "isReusableAllowed" BOOLEAN NOT NULL DEFAULT true,
    "status" "WidgetStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WidgetDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Page" (
    "id" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "slugAr" TEXT NOT NULL,
    "slugEn" TEXT NOT NULL,
    "pageTypeId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "parentId" TEXT,
    "status" "PageStatus" NOT NULL DEFAULT 'DRAFT',
    "contentFlags" JSONB,
    "seoJson" JSONB,
    "ogJson" JSONB,
    "canonicalUrlAr" TEXT,
    "canonicalUrlEn" TEXT,
    "indexable" BOOLEAN NOT NULL DEFAULT true,
    "ordering" INTEGER NOT NULL DEFAULT 0,
    "publishedAt" TIMESTAMP(3),
    "scheduledAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Page_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PageWidget" (
    "id" TEXT NOT NULL,
    "pageId" TEXT NOT NULL,
    "widgetDefinitionId" TEXT NOT NULL,
    "reusableWidgetId" TEXT,
    "contentAr" JSONB NOT NULL,
    "contentEn" JSONB NOT NULL,
    "config" JSONB,
    "ordering" INTEGER NOT NULL DEFAULT 0,
    "status" "WidgetStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PageWidget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReusableWidget" (
    "id" TEXT NOT NULL,
    "key" TEXT,
    "name" TEXT NOT NULL,
    "widgetDefinitionId" TEXT NOT NULL,
    "contentAr" JSONB NOT NULL,
    "contentEn" JSONB NOT NULL,
    "config" JSONB,
    "status" "WidgetStatus" NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReusableWidget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NavigationItem" (
    "id" TEXT NOT NULL,
    "labelAr" TEXT NOT NULL,
    "labelEn" TEXT NOT NULL,
    "pageId" TEXT,
    "externalLinkId" TEXT,
    "url" TEXT,
    "parentId" TEXT,
    "ordering" INTEGER NOT NULL DEFAULT 0,
    "visibleInAr" BOOLEAN NOT NULL DEFAULT true,
    "visibleInEn" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NavigationItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FooterSection" (
    "id" TEXT NOT NULL,
    "titleAr" TEXT,
    "titleEn" TEXT,
    "contentAr" JSONB NOT NULL,
    "contentEn" JSONB NOT NULL,
    "ordering" INTEGER NOT NULL DEFAULT 0,
    "visibleInAr" BOOLEAN NOT NULL DEFAULT true,
    "visibleInEn" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FooterSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlogCategory" (
    "id" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "slugAr" TEXT NOT NULL,
    "slugEn" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlogCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlogTag" (
    "id" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "slugAr" TEXT NOT NULL,
    "slugEn" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlogTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlogPost" (
    "id" TEXT NOT NULL,
    "pageId" TEXT,
    "categoryId" TEXT,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "slugAr" TEXT NOT NULL,
    "slugEn" TEXT NOT NULL,
    "excerptAr" TEXT,
    "excerptEn" TEXT,
    "contentAr" TEXT,
    "contentEn" TEXT,
    "coverMediaId" TEXT,
    "status" "PageStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "scheduledAt" TIMESTAMP(3),
    "seoJson" JSONB,
    "ogJson" JSONB,
    "canonicalUrlAr" TEXT,
    "canonicalUrlEn" TEXT,
    "indexable" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlogPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlogPostTag" (
    "blogPostId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,

    CONSTRAINT "BlogPostTag_pkey" PRIMARY KEY ("blogPostId","tagId")
);

-- CreateTable
CREATE TABLE "FeatureCategory" (
    "id" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "slugAr" TEXT NOT NULL,
    "slugEn" TEXT NOT NULL,
    "descriptionAr" TEXT,
    "descriptionEn" TEXT,
    "ordering" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FeatureCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PricingPlan" (
    "id" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "descriptionAr" TEXT,
    "descriptionEn" TEXT,
    "monthlyPrice" DECIMAL(65,30),
    "yearlyPrice" DECIMAL(65,30),
    "monthlyPriceBeforeDiscount" DECIMAL(65,30),
    "yearlyPriceBeforeDiscount" DECIMAL(65,30),
    "currency" TEXT,
    "isMostPopular" BOOLEAN NOT NULL DEFAULT false,
    "ordering" INTEGER NOT NULL DEFAULT 0,
    "ctaLabelAr" TEXT,
    "ctaLabelEn" TEXT,
    "ctaExternalLinkKey" TEXT,
    "featuresJson" JSONB,
    "status" "PageStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PricingPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PricingModule" (
    "id" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "iconMediaId" TEXT,
    "tooltipAr" TEXT,
    "tooltipEn" TEXT,
    "ordering" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PricingModule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PricingPlanModule" (
    "pricingPlanId" TEXT NOT NULL,
    "pricingModuleId" TEXT NOT NULL,

    CONSTRAINT "PricingPlanModule_pkey" PRIMARY KEY ("pricingPlanId","pricingModuleId")
);

-- CreateTable
CREATE TABLE "PricingComparisonRow" (
    "id" TEXT NOT NULL,
    "labelAr" TEXT NOT NULL,
    "labelEn" TEXT NOT NULL,
    "values" JSONB NOT NULL,
    "ordering" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PricingComparisonRow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FAQItem" (
    "id" TEXT NOT NULL,
    "categoryKey" TEXT,
    "questionAr" TEXT NOT NULL,
    "questionEn" TEXT NOT NULL,
    "answerAr" TEXT NOT NULL,
    "answerEn" TEXT NOT NULL,
    "showOnHome" BOOLEAN NOT NULL DEFAULT false,
    "ordering" INTEGER NOT NULL DEFAULT 0,
    "status" "PageStatus" NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FAQItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OnboardingVideo" (
    "id" TEXT NOT NULL,
    "categoryKey" TEXT,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "descriptionAr" TEXT,
    "descriptionEn" TEXT,
    "videoSourceUrl" TEXT,
    "uploadedMediaId" TEXT,
    "thumbnailMediaId" TEXT,
    "ordering" INTEGER NOT NULL DEFAULT 0,
    "status" "PageStatus" NOT NULL DEFAULT 'DRAFT',
    "seoJson" JSONB,
    "ogJson" JSONB,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OnboardingVideo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequestType" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "labelAr" TEXT NOT NULL,
    "labelEn" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "ordering" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RequestType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FormSubmission" (
    "id" TEXT NOT NULL,
    "requestTypeId" TEXT,
    "fullName" TEXT NOT NULL,
    "companyName" TEXT,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "country" TEXT,
    "city" TEXT,
    "message" TEXT NOT NULL,
    "attachmentsJson" JSONB,
    "status" "RequestStatus" NOT NULL DEFAULT 'NEW',
    "odooSyncStatus" "OdooSyncStatus" NOT NULL DEFAULT 'PENDING',
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FormSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OdooSyncLog" (
    "id" TEXT NOT NULL,
    "formSubmissionId" TEXT NOT NULL,
    "targetObject" "OdooTargetObject" NOT NULL,
    "status" "OdooSyncStatus" NOT NULL DEFAULT 'PENDING',
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "payloadSnapshot" JSONB,
    "externalRecordId" TEXT,
    "retryAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OdooSyncLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StaffUser_email_key" ON "StaffUser"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Role_key_key" ON "Role"("key");

-- CreateIndex
CREATE UNIQUE INDEX "Permission_key_key" ON "Permission"("key");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");

-- CreateIndex
CREATE INDEX "PasswordResetToken_staffUserId_idx" ON "PasswordResetToken"("staffUserId");

-- CreateIndex
CREATE INDEX "PasswordResetToken_expiresAt_idx" ON "PasswordResetToken"("expiresAt");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_idx" ON "AuditLog"("actorId");

-- CreateIndex
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "SiteSettings_singletonKey_key" ON "SiteSettings"("singletonKey");

-- CreateIndex
CREATE UNIQUE INDEX "BrandingSettings_singletonKey_key" ON "BrandingSettings"("singletonKey");

-- CreateIndex
CREATE UNIQUE INDEX "ExternalLink_key_key" ON "ExternalLink"("key");

-- CreateIndex
CREATE INDEX "ExternalLink_type_idx" ON "ExternalLink"("type");

-- CreateIndex
CREATE INDEX "ExternalLink_status_idx" ON "ExternalLink"("status");

-- CreateIndex
CREATE INDEX "ExternalLink_ordering_idx" ON "ExternalLink"("ordering");

-- CreateIndex
CREATE INDEX "PublicRedirect_sourcePath_idx" ON "PublicRedirect"("sourcePath");

-- CreateIndex
CREATE INDEX "PublicRedirect_active_idx" ON "PublicRedirect"("active");

-- CreateIndex
CREATE INDEX "PublicRedirect_language_idx" ON "PublicRedirect"("language");

-- CreateIndex
CREATE UNIQUE INDEX "MediaFile_storageKey_key" ON "MediaFile"("storageKey");

-- CreateIndex
CREATE INDEX "MediaFile_category_idx" ON "MediaFile"("category");

-- CreateIndex
CREATE INDEX "MediaFile_uploadedById_idx" ON "MediaFile"("uploadedById");

-- CreateIndex
CREATE UNIQUE INDEX "PageType_key_key" ON "PageType"("key");

-- CreateIndex
CREATE UNIQUE INDEX "Template_key_key" ON "Template"("key");

-- CreateIndex
CREATE INDEX "Template_pageTypeId_idx" ON "Template"("pageTypeId");

-- CreateIndex
CREATE INDEX "Template_status_idx" ON "Template"("status");

-- CreateIndex
CREATE UNIQUE INDEX "WidgetDefinition_key_key" ON "WidgetDefinition"("key");

-- CreateIndex
CREATE INDEX "WidgetDefinition_category_idx" ON "WidgetDefinition"("category");

-- CreateIndex
CREATE INDEX "WidgetDefinition_status_idx" ON "WidgetDefinition"("status");

-- CreateIndex
CREATE INDEX "Page_parentId_idx" ON "Page"("parentId");

-- CreateIndex
CREATE INDEX "Page_pageTypeId_idx" ON "Page"("pageTypeId");

-- CreateIndex
CREATE INDEX "Page_templateId_idx" ON "Page"("templateId");

-- CreateIndex
CREATE INDEX "Page_status_idx" ON "Page"("status");

-- CreateIndex
CREATE INDEX "Page_slugAr_idx" ON "Page"("slugAr");

-- CreateIndex
CREATE INDEX "Page_slugEn_idx" ON "Page"("slugEn");

-- CreateIndex
CREATE UNIQUE INDEX "Page_parentId_slugAr_key" ON "Page"("parentId", "slugAr");

-- CreateIndex
CREATE UNIQUE INDEX "Page_parentId_slugEn_key" ON "Page"("parentId", "slugEn");

-- CreateIndex
CREATE INDEX "PageWidget_pageId_ordering_idx" ON "PageWidget"("pageId", "ordering");

-- CreateIndex
CREATE INDEX "PageWidget_widgetDefinitionId_idx" ON "PageWidget"("widgetDefinitionId");

-- CreateIndex
CREATE UNIQUE INDEX "ReusableWidget_key_key" ON "ReusableWidget"("key");

-- CreateIndex
CREATE INDEX "ReusableWidget_widgetDefinitionId_idx" ON "ReusableWidget"("widgetDefinitionId");

-- CreateIndex
CREATE INDEX "ReusableWidget_status_idx" ON "ReusableWidget"("status");

-- CreateIndex
CREATE INDEX "NavigationItem_parentId_idx" ON "NavigationItem"("parentId");

-- CreateIndex
CREATE INDEX "NavigationItem_ordering_idx" ON "NavigationItem"("ordering");

-- CreateIndex
CREATE INDEX "FooterSection_ordering_idx" ON "FooterSection"("ordering");

-- CreateIndex
CREATE UNIQUE INDEX "BlogCategory_slugAr_key" ON "BlogCategory"("slugAr");

-- CreateIndex
CREATE UNIQUE INDEX "BlogCategory_slugEn_key" ON "BlogCategory"("slugEn");

-- CreateIndex
CREATE UNIQUE INDEX "BlogTag_slugAr_key" ON "BlogTag"("slugAr");

-- CreateIndex
CREATE UNIQUE INDEX "BlogTag_slugEn_key" ON "BlogTag"("slugEn");

-- CreateIndex
CREATE UNIQUE INDEX "BlogPost_pageId_key" ON "BlogPost"("pageId");

-- CreateIndex
CREATE INDEX "BlogPost_status_idx" ON "BlogPost"("status");

-- CreateIndex
CREATE INDEX "BlogPost_slugAr_idx" ON "BlogPost"("slugAr");

-- CreateIndex
CREATE INDEX "BlogPost_slugEn_idx" ON "BlogPost"("slugEn");

-- CreateIndex
CREATE UNIQUE INDEX "FeatureCategory_slugAr_key" ON "FeatureCategory"("slugAr");

-- CreateIndex
CREATE UNIQUE INDEX "FeatureCategory_slugEn_key" ON "FeatureCategory"("slugEn");

-- CreateIndex
CREATE UNIQUE INDEX "RequestType_key_key" ON "RequestType"("key");

-- CreateIndex
CREATE UNIQUE INDEX "FormSubmission_idempotencyKey_key" ON "FormSubmission"("idempotencyKey");

-- CreateIndex
CREATE INDEX "FormSubmission_status_idx" ON "FormSubmission"("status");

-- CreateIndex
CREATE INDEX "FormSubmission_odooSyncStatus_idx" ON "FormSubmission"("odooSyncStatus");

-- CreateIndex
CREATE INDEX "FormSubmission_requestTypeId_idx" ON "FormSubmission"("requestTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "OdooSyncLog_idempotencyKey_key" ON "OdooSyncLog"("idempotencyKey");

-- CreateIndex
CREATE INDEX "OdooSyncLog_formSubmissionId_idx" ON "OdooSyncLog"("formSubmissionId");

-- CreateIndex
CREATE INDEX "OdooSyncLog_status_idx" ON "OdooSyncLog"("status");

-- CreateIndex
CREATE INDEX "OdooSyncLog_targetObject_idx" ON "OdooSyncLog"("targetObject");

-- AddForeignKey
ALTER TABLE "StaffRole" ADD CONSTRAINT "StaffRole_staffUserId_fkey" FOREIGN KEY ("staffUserId") REFERENCES "StaffUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffRole" ADD CONSTRAINT "StaffRole_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_staffUserId_fkey" FOREIGN KEY ("staffUserId") REFERENCES "StaffUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Template" ADD CONSTRAINT "Template_pageTypeId_fkey" FOREIGN KEY ("pageTypeId") REFERENCES "PageType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Page" ADD CONSTRAINT "Page_pageTypeId_fkey" FOREIGN KEY ("pageTypeId") REFERENCES "PageType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Page" ADD CONSTRAINT "Page_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "Template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Page" ADD CONSTRAINT "Page_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Page"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Page" ADD CONSTRAINT "Page_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "StaffUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Page" ADD CONSTRAINT "Page_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "StaffUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PageWidget" ADD CONSTRAINT "PageWidget_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "Page"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PageWidget" ADD CONSTRAINT "PageWidget_widgetDefinitionId_fkey" FOREIGN KEY ("widgetDefinitionId") REFERENCES "WidgetDefinition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PageWidget" ADD CONSTRAINT "PageWidget_reusableWidgetId_fkey" FOREIGN KEY ("reusableWidgetId") REFERENCES "ReusableWidget"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReusableWidget" ADD CONSTRAINT "ReusableWidget_widgetDefinitionId_fkey" FOREIGN KEY ("widgetDefinitionId") REFERENCES "WidgetDefinition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NavigationItem" ADD CONSTRAINT "NavigationItem_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "NavigationItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlogPost" ADD CONSTRAINT "BlogPost_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "Page"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlogPost" ADD CONSTRAINT "BlogPost_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "BlogCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlogPostTag" ADD CONSTRAINT "BlogPostTag_blogPostId_fkey" FOREIGN KEY ("blogPostId") REFERENCES "BlogPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlogPostTag" ADD CONSTRAINT "BlogPostTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "BlogTag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PricingPlanModule" ADD CONSTRAINT "PricingPlanModule_pricingPlanId_fkey" FOREIGN KEY ("pricingPlanId") REFERENCES "PricingPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PricingPlanModule" ADD CONSTRAINT "PricingPlanModule_pricingModuleId_fkey" FOREIGN KEY ("pricingModuleId") REFERENCES "PricingModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormSubmission" ADD CONSTRAINT "FormSubmission_requestTypeId_fkey" FOREIGN KEY ("requestTypeId") REFERENCES "RequestType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OdooSyncLog" ADD CONSTRAINT "OdooSyncLog_formSubmissionId_fkey" FOREIGN KEY ("formSubmissionId") REFERENCES "FormSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE;
