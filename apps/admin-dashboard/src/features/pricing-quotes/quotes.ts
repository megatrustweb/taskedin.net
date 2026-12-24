import type { QuoteStage } from "@taskedin/shared-types-validation";
import type { AdminApiClient } from "../../lib/api-client";
import type { PaginatedResponse, RepeatMetadata } from "../../lib/types";

interface Name {
  nameAr: string;
  nameEn: string;
}
export interface QuoteSummary extends RepeatMetadata {
  id: string;
  fullName: string;
  email: string;
  companyName: string;
  pricingPlanId: string | null;
  quoteSnapshot: Name & { teamSize: number };
  quoteStatus: QuoteStage;
  quoteVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface QuoteRecord extends QuoteSummary {
  phone: string;
  country: string;
  requestType: { labelAr: string; labelEn: string };
  odooSyncStatus: string;
  odooSimulation?: boolean;
  quoteSnapshot: QuoteSummary["quoteSnapshot"] & {
    modules: (Name & { id: string })[];
    message: string;
  };
}

type QuoteList = PaginatedResponse<QuoteSummary> & { plans: (Name & { id: string })[] };
const url = "/forms/quotes";
export const quotePath = "/pricing/quote-requests";
export function listQuotes(api: AdminApiClient, query: string) {
  return api.get<QuoteList>(`${url}?${query}`);
}
export function readQuote(api: AdminApiClient, id: string) {
  return api.get<QuoteRecord>(`${url}/${encodeURIComponent(id)}`);
}
export function updateQuote(api: AdminApiClient, record: QuoteRecord, stage: QuoteStage) {
  return api.patch<QuoteRecord>(`${url}/${encodeURIComponent(record.id)}/status`, {
    stage,
    version: record.quoteVersion
  });
}
