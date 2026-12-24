import type { PaginationMeta, RepeatMetadata, RequestStatus } from "../../lib/types";

export type PopupLeadStatus = RequestStatus;
export type PopupLeadSort = "createdAt" | "updatedAt";
export type PopupLeadDirection = "asc" | "desc";

export interface PopupLeadRecord extends RepeatMetadata {
  odooSyncStatus?: "PENDING" | "RETRYING" | "SUCCESS" | "FAILED" | null;
  odooSimulation?: boolean;
  id: string;
  popupCampaignId: string | null;
  pageId: string | null;
  campaignNameAr: string;
  campaignNameEn: string;
  campaignPublicRevision: number;
  pagePath: string;
  language: "AR" | "EN";
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  companyName: string;
  role: string;
  status: PopupLeadStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface PopupLeadCampaignOption {
  id: string;
  nameAr: string;
  nameEn: string;
}

export interface PopupLeadsSearchInput {
  q?: string;
  status?: PopupLeadStatus;
  popupCampaignId?: string;
  page: number;
  pageSize: 10 | 20 | 50 | 100 | 200;
  sort: PopupLeadSort;
  direction: PopupLeadDirection;
}

export interface PopupLeadsSearchResponse {
  items: PopupLeadRecord[];
  pagination: PaginationMeta;
  campaignOptions: PopupLeadCampaignOption[];
}

export interface UpdatePopupLeadStatusInput {
  status: PopupLeadStatus;
  expectedVersion: number;
}
