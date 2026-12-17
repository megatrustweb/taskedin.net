import type {
  PopupCampaignWrite,
  PopupCampaignKind,
  PopupCampaignStatus,
  PopupTargetMode
} from "@taskedin/shared-types-validation";

export interface PopupPaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface PopupCampaignSummary {
  id: string;
  kind: PopupCampaignKind;
  nameAr: string;
  nameEn: string;
  status: PopupCampaignStatus;
  targetMode: PopupTargetMode;
  targetPageCount: number;
  priority: number;
  delayMs: number;
  trigger?: PopupCampaignWrite["config"]["trigger"];
  publicRevision: number;
  version: number;
  activatedAt: string | null;
  updatedAt: string;
}

interface PopupCampaignMetadata {
  id: string;
  status: PopupCampaignStatus;
  publicRevision: number;
  version: number;
  activatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type PopupCampaignDetail = PopupCampaignWrite & PopupCampaignMetadata;

export interface PopupTypeDefaults {
  kind: PopupCampaignKind;
  version: number;
  defaults: PopupCampaignWrite | null;
}

export interface PopupListResponse {
  items: PopupCampaignSummary[];
  pagination: PopupPaginationMeta;
}

export type CreatePopupInput = PopupCampaignWrite;
export type UpdatePopupInput = PopupCampaignWrite & { expectedVersion: number };
export interface DuplicatePopupInput {
  nameAr: string;
  nameEn: string;
  expectedVersion: number;
}
export interface PopupVersionInput {
  expectedVersion: number;
}

export interface PopupTargetConflict {
  campaignId: string;
  nameAr: string;
  nameEn: string;
  overlappingPageIds?: string[];
}

export interface CheckPopupTargetConflictsInput {
  campaignId?: string;
  targetMode: PopupTargetMode;
  targetPageIds: string[];
}
