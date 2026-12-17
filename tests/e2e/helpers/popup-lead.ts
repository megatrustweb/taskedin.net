import { PrismaClient } from "../../../packages/database/generated/prisma-client/index.js";
import type { PopupLeadReceipt, PopupLeadSubmissionInput } from "@taskedin/shared-types-validation";
import type { APIRequestContext } from "@playwright/test";

if (!process.env.DATABASE_URL) process.loadEnvFile(".env");

const apiBaseUrl = `http://localhost:${Number(process.env.PLAYWRIGHT_BACKEND_PORT ?? 4100)}/api/v1`;

export interface PopupLeadRecord {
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
  status: "NEW" | "IN_PROGRESS" | "RESOLVED";
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface PopupLeadFixture {
  campaignId: string;
  createdLeadIds: string[];
  cleanup: () => Promise<void>;
  countByIdempotencyKey: (idempotencyKey: string) => Promise<number>;
  get: (id: string) => Promise<PopupLeadRecord | null>;
  legacyFormCounts: () => Promise<{ formSubmissions: number; odooSyncLogs: number }>;
  submit: (request: APIRequestContext, input: PopupLeadSubmissionInput) => Promise<PopupLeadRecord>;
  track: (id: string) => Promise<void>;
}

export function createPopupLeadFixture(campaignId: string): PopupLeadFixture {
  const prisma = new PrismaClient();
  const createdLeadIds: string[] = [];
  const verifiedLeadIds = new Set<string>();

  async function get(id: string): Promise<PopupLeadRecord | null> {
    const record = await prisma.popupLeadSubmission.findUnique({ where: { id } });
    return record ? serializeLead(record) : null;
  }

  async function track(id: string) {
    const record = await prisma.popupLeadSubmission.findUnique({
      where: { id },
      select: { id: true, popupCampaignId: true }
    });
    if (!record || record.popupCampaignId !== campaignId) {
      throw new Error(`Popup lead ${id} does not belong to the E2E campaign.`);
    }
    if (!verifiedLeadIds.has(id)) createdLeadIds.push(id);
    verifiedLeadIds.add(id);
  }

  return {
    campaignId,
    createdLeadIds,
    get,
    track,
    countByIdempotencyKey: (idempotencyKey) =>
      prisma.popupLeadSubmission.count({ where: { idempotencyKey } }),
    legacyFormCounts: async () => ({
      formSubmissions: await prisma.formSubmission.count(),
      odooSyncLogs: await prisma.odooSyncLog.count()
    }),
    submit: async (request, input) => {
      const response = await request.post(`${apiBaseUrl}/public/popup-leads`, { data: input });
      if (!response.ok()) {
        throw new Error(
          `POST /public/popup-leads failed (${response.status()}): ${await response.text()}`
        );
      }
      const receipt = (await response.json()) as PopupLeadReceipt;
      await track(receipt.id);
      const record = await get(receipt.id);
      if (!record) throw new Error(`Created popup lead ${receipt.id} was not found.`);
      return record;
    },
    cleanup: async () => {
      try {
        for (const id of createdLeadIds) {
          const current = await prisma.popupLeadSubmission.findUnique({
            where: { id },
            select: { popupCampaignId: true }
          });
          if (!current) continue;
          const relationStillMatches = current.popupCampaignId === campaignId;
          const verifiedBeforeSourceDeletion =
            current.popupCampaignId === null && verifiedLeadIds.has(id);
          if (!relationStillMatches && !verifiedBeforeSourceDeletion) {
            throw new Error(`Refusing to remove popup lead ${id}: campaign ownership changed.`);
          }
          await prisma.popupLeadSubmission.delete({ where: { id } });
        }
      } finally {
        await prisma.$disconnect();
      }
    }
  };
}

function serializeLead(record: {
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
  status: "NEW" | "IN_PROGRESS" | "RESOLVED";
  version: number;
  createdAt: Date;
  updatedAt: Date;
}): PopupLeadRecord {
  return {
    ...record,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
}
