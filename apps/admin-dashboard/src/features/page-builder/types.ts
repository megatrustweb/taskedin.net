import type { FeatureDetailLayout, PublicMedia } from "@taskedin/shared-types-validation";

export type PageBuilderStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";
export type PageStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type PageCompositionMode = "TEMPLATE" | "CUSTOM";
export type PagePurpose =
  | "HOME"
  | "STANDARD"
  | "ABOUT"
  | "FEATURES_INDEX"
  | "FEATURE_DETAIL"
  | "BLOG_INDEX"
  | "BLOG_POST"
  | "PRICING"
  | "CONTACT"
  | "FAQ"
  | "ONBOARDING"
  | "POLICY"
  | "NOT_FOUND";

export type PageBuilderJsonValue =
  | string
  | number
  | boolean
  | null
  | PageBuilderJsonObject
  | PageBuilderJsonValue[];

export interface PageBuilderJsonObject {
  [key: string]: PageBuilderJsonValue;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface PaginatedResponse<Item> {
  items: Item[];
  pagination: PaginationMeta;
}

export interface BlockUsage {
  templateCount: number;
  pageCount: number;
}

export interface BlockPreviewProjection {
  defaultContentAr: PageBuilderJsonObject;
  defaultContentEn: PageBuilderJsonObject;
  defaultConfig?: PageBuilderJsonObject | null;
  catalogRevision: number;
  schemaVersion: number;
  renderer: {
    id: string;
    key: string;
    schema: PageBuilderJsonObject;
  };
  previewMedia: PublicMedia[];
}

export interface BlockSummary {
  id: string;
  key: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  category: string;
  styleKey: string;
  status: PageBuilderStatus;
  version: number;
  updatedAt: string;
  rendererDefinitionId: string;
  renderer?: { key: string };
  usage: BlockUsage;
  preview?: BlockPreviewProjection;
}

export type PreviewBlockSummary = BlockSummary & { preview: BlockPreviewProjection };

export interface BlockListResponse extends PaginatedResponse<BlockSummary> {
  categories: string[];
}

export type BlockUsageKind = "pages" | "templates";
export interface BlockUsageOwner {
  id: string;
  titleAr: string;
  titleEn: string;
  purpose: PagePurpose;
  status: PageStatus | PageBuilderStatus;
  active: number;
  hidden: number;
}

export interface BlockDefinition extends BlockSummary {
  defaultContentAr: PageBuilderJsonObject;
  defaultContentEn: PageBuilderJsonObject;
  defaultConfig?: PageBuilderJsonObject | null;
  catalogRevision: number;
  schemaVersion: number;
  renderer: {
    id: string;
    key: string;
    schema: PageBuilderJsonObject;
  };
  previewMedia: PublicMedia[];
}

export interface BlockDefaultsInput {
  contentAr: PageBuilderJsonObject;
  contentEn: PageBuilderJsonObject;
  config?: PageBuilderJsonObject | null;
  expectedVersion: number;
}

export interface BlockReference {
  id: string;
  key: string;
  nameAr: string;
  nameEn: string;
  category: string;
  styleKey: string;
  status: PageBuilderStatus;
  rendererDefinitionId: string;
  renderer: {
    key: string;
    schema: PageBuilderJsonObject;
  };
}

export interface TemplateSection {
  id: string;
  templateId: string;
  blockDefinitionId: string;
  contentAr: PageBuilderJsonObject;
  contentEn: PageBuilderJsonObject;
  config?: PageBuilderJsonObject | null;
  ordering: number;
  status: PageBuilderStatus;
  isRequired: boolean;
  version: number;
  blockDefinition?: BlockReference;
  createdAt?: string;
  updatedAt?: string;
}

export interface TemplateSummary {
  id: string;
  key: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  purpose: PagePurpose;
  isSystem: boolean;
  status: PageBuilderStatus;
  revision: number;
  version: number;
  sectionCount: number;
  pageCount: number;
  updatedAt: string;
}

export interface TemplateDetail extends Omit<TemplateSummary, "sectionCount"> {
  sections: TemplateSection[];
  previewMedia: PublicMedia[];
  createdAt: string;
}

export interface CreateTemplateInput {
  key: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  purpose: PagePurpose;
}

export interface UpdateTemplateInput {
  key?: string;
  nameAr?: string;
  nameEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  purpose?: PagePurpose;
  expectedVersion: number;
}

export interface DuplicateTemplateInput extends CreateTemplateInput {
  expectedVersion: number;
}

export interface TemplateDependencies {
  pageCount: number;
  pages: Array<{
    id: string;
    titleAr: string;
    titleEn: string;
    compositionMode: PageCompositionMode;
    status: PageStatus;
    slugAr?: string;
    slugEn?: string;
    parent?: { slugAr: string; slugEn: string } | null;
  }>;
}

export interface OwnerVersionInput {
  expectedOwnerVersion: number;
}

export interface SectionAddInput extends OwnerVersionInput {
  blockDefinitionId: string;
  featureDetailLayout?: FeatureDetailLayout;
}

export interface SectionVersionInput extends OwnerVersionInput {
  expectedSectionVersion: number;
}

export interface SectionContentInput extends OwnerVersionInput {
  contentAr: PageBuilderJsonObject;
  contentEn: PageBuilderJsonObject;
  config?: PageBuilderJsonObject | null;
  expectedVersion: number;
}

export interface SectionOrderInput extends OwnerVersionInput {
  sections: Array<{ id: string; ordering: number }>;
}

export interface SectionHistoryInput extends OwnerVersionInput {
  removed: Array<{ id: string; expectedSectionVersion: number }>;
  sections: Array<
    | { id: string }
    | {
        blockDefinitionId: string;
        contentAr: PageBuilderJsonObject;
        contentEn: PageBuilderJsonObject;
        config: PageBuilderJsonObject | null;
        status: PageBuilderStatus;
        isRequired?: boolean;
      }
  >;
}

export interface SectionHistoryResult {
  sections: Array<{ id: string; ordering: number; version: number }>;
}

export interface SectionMutationResponse<Section = TemplateSection> {
  ownerVersion: number;
  ownerRevision?: number;
  section: Section;
}

export interface PageSection {
  id: string;
  pageId: string;
  blockDefinitionId: string;
  rendererDefinitionId: string;
  sourceTemplateId?: string;
  sourceTemplateSectionId?: string | null;
  contentAr: PageBuilderJsonObject;
  contentEn: PageBuilderJsonObject;
  config?: PageBuilderJsonObject | null;
  ordering: number;
  status: PageBuilderStatus;
  version: number;
  blockDefinition?: BlockDefinition;
  renderer?: {
    id: string;
    key: string;
    nameAr: string;
    nameEn: string;
    category: string;
    schema: PageBuilderJsonObject;
  };
}

export interface PageCompositionOwner {
  id: string;
  purpose: PagePurpose;
  compositionMode: PageCompositionMode;
  version: number;
  sourceTemplateId: string;
  sourceTemplateRevision?: number | null;
}

export interface PageCompositionResponse {
  page: PageCompositionOwner;
  section?: PageSection;
  sections?: Array<{ id: string; ordering: number }>;
  removedSectionId?: string;
  appliedTemplateId?: string;
  addedSectionCount?: number;
}
