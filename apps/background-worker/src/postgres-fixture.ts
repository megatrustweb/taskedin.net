import { randomUUID } from "node:crypto";
import { PrismaClient, type OdooSettings } from "@taskedin/database/client";
import { createSimulatedOdooService, type OdooSimulationStep } from "@taskedin/odoo";
import type { OdooSyncJobPayload } from "@taskedin/shared-types-validation";
import { afterAll, beforeAll, expect, vi } from "vitest";
import { dispatchDueOdooJobs, processOdooSyncJob } from "./index.js";

const env = { APP_ENV: "test", ODOO_SIMULATION_ENABLED: "true" };

function isolatedClient(value: string | undefined) {
  if (!value || !URL.canParse(value)) throw new Error("Odoo QA database URL required");
  const url = new URL(value);
  if (
    !["postgresql:", "postgres:"].includes(url.protocol) ||
    url.hostname !== "127.0.0.1" ||
    url.pathname !== "/taskedin_odoo_qa" ||
    url.search !== "?schema=odoo_worker_qa" ||
    url.hash
  )
    throw new Error("Odoo worker tests require their own local database and schema");
  return new PrismaClient({ datasourceUrl: url.href, log: [] });
}

export function postgresFixture(qa: string | undefined) {
  let prisma: PrismaClient;
  let initial: OdooSettings;
  let version: number;
  type FormJob = OdooSyncJobPayload & { formSubmissionId: string };
  const owned: FormJob[] = [];

  const popups: { id: string; campaign: string; log: string }[] = [];
  async function configure(
    enabled: boolean,
    route = "demo_request",
    popupCampaignIds: string[] = []
  ) {
    const changed = await prisma.odooSettings.update({
      where: { id: "odoo", version },
      data: { enabled, routes: [route], popupCampaignIds, version: { increment: 1 } }
    });
    version = changed.version;
  }

  beforeAll(async () => {
    prisma = isolatedClient(qa);
    initial = await prisma.odooSettings.findUniqueOrThrow({ where: { id: "odoo" } });
    version = initial.version;
    await configure(true);
  });

  afterAll(async () => {
    if (!prisma) return;
    try {
      const ids = [...owned.map((job) => job.syncLogId), ...popups.map((job) => job.log)];
      await prisma.$transaction(async (tx) => {
        await tx.auditLog.deleteMany({
          where: {
            entityId: { in: ids },
            entityType: "OdooSyncLog",
            action: { in: ["odoo.simulation_outcome", "odoo.delivery_outcome"] }
          }
        });
        await tx.odooSyncLog.deleteMany({ where: { id: { in: ids } } });
        await tx.formSubmission.deleteMany({
          where: { id: { in: owned.map((job) => job.formSubmissionId) }, odooTest: true }
        });
        await tx.popupLeadSubmission.deleteMany({
          where: { id: { in: popups.map((item) => item.id) } }
        });
        await tx.popupCampaign.deleteMany({
          where: { id: { in: popups.map((item) => item.campaign) } }
        });
        if (initial && version !== initial.version) {
          const { enabled, routes, popupCampaignIds, updatedAt } = initial;
          await tx.odooSettings.update({
            where: { id: "odoo", version },
            data: { enabled, routes, popupCampaignIds, updatedAt, version: initial.version }
          });
        }
      });
    } finally {
      await prisma.$disconnect();
    }
  });

  async function seed(simulation = true, routeKey = "demo_request") {
    const job: FormJob = {
      syncLogId: randomUUID(),
      version: 1,
      formSubmissionId: randomUUID(),
      popupLeadSubmissionId: null,
      targetObject: "CRM_LEAD",
      idempotencyKey: randomUUID()
    };
    await prisma.formSubmission.create({
      data: {
        id: job.formSubmissionId,
        idempotencyKey: job.idempotencyKey,
        fullName: "Example User",
        email: "demo@example.invalid",
        odooTest: true,
        country: "EG",
        message: "طلب تجريبي لفحص مزامنة البيانات",
        odooLogs: {
          create: {
            id: job.syncLogId,
            idempotencyKey: job.idempotencyKey,
            targetObject: job.targetObject,
            simulation,
            routeKey,
            mapping: {
              phoneField: "phone",
              includeCity: true,
              includeCountry: false,
              includeCompany: false
            },
            retryAt: new Date(Date.now() - 1000)
          }
        }
      }
    });
    owned.push(job);
    return job;
  }

  function read(job: OdooSyncJobPayload) {
    return prisma.odooSyncLog.findUniqueOrThrow({
      where: { id: job.syncLogId },
      include: { formSubmission: { select: { odooSyncStatus: true } } }
    });
  }

  function adapter(...steps: OdooSimulationStep[]) {
    const syncService = createSimulatedOdooService(steps);
    const calls = vi.spyOn(syncService, "syncServiceRequest");
    const process = (job: OdooSyncJobPayload) =>
      processOdooSyncJob(job, { prisma, env, syncService });
    return { process, calls };
  }

  async function dispatch() {
    // The dispatcher may finalize abandoned leases. Never run it against another test's claim.
    const foreignClaims = await prisma.odooSyncLog.count({
      where: {
        simulation: true,
        leaseUntil: { not: null },
        id: { notIn: [...owned.map((job) => job.syncLogId), ...popups.map((job) => job.log)] }
      }
    });
    expect(foreignClaims).toBe(0);
    const queue = { add: vi.fn<() => Promise<void>>() };
    await dispatchDueOdooJobs({ env, prisma, queue });
    return queue.add;
  }

  async function seedPopup() {
    const id = randomUUID(),
      campaign = randomUUID(),
      log = randomUUID(),
      key = randomUUID();
    const job = {
      syncLogId: log,
      formSubmissionId: null,
      popupLeadSubmissionId: id,
      targetObject: "CRM_LEAD" as const,
      idempotencyKey: "popup-lead-" + key,
      version: 1
    };
    await prisma.popupLeadSubmission.create({
      data: {
        id,
        idempotencyKey: key,
        firstName: "Demo",
        lastName: "Person",
        companyName: "Example",
        email: "demo@example.invalid",
        phone: "+123456789",
        role: "Manager",
        language: "EN",
        pagePath: "/",
        campaignNameEn: "Example inquiry",
        campaignNameAr: "استفسار تجريبي",
        campaignPublicRevision: 1,
        popupCampaign: {
          create: {
            id: campaign,
            kind: "CONTACT_FORM",
            nameAr: "استفسار تجريبي",
            nameEn: "Example inquiry",
            contentAr: {},
            contentEn: {},
            config: {}
          }
        },
        odooSyncStatus: "PENDING",
        odooLogs: {
          create: {
            id: log,
            idempotencyKey: job.idempotencyKey,
            routeKey: "popup_lead",
            simulation: true,
            targetObject: job.targetObject,
            retryAt: new Date(0),
            mapping: {
              phoneField: "phone",
              includeCity: false,
              includeCompany: true,
              includeCountry: false
            }
          }
        }
      }
    });
    popups.push({ id, campaign, log });
    return { job, campaign };
  }
  return {
    get prisma() {
      return prisma;
    },
    seed,
    seedPopup,
    read,
    adapter,
    dispatch,
    configure
  };
}
