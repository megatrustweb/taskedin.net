import type { OdooSyncResult } from "@taskedin/odoo";
import { afterEach, describe, expect, it, vi } from "vitest";
import { deliveryOutcome, loadWorkerRuntimeConfig } from "./delivery-policy.js";

const now = new Date("2026-01-01T00:00:00Z");
const limited: OdooSyncResult = {
  status: "failed",
  targetObject: "crm_lead",
  message: "ODOO_RATE_LIMITED",
  retryable: true
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Odoo outcome policy", () => {
  it("bounds the queue owner's retry budget", () => {
    for (const value of ["-1", "0", "NaN", "1.2", "10000000"]) {
      expect(
        loadWorkerRuntimeConfig({
          ODOO_SYNC_MAX_ATTEMPTS: value,
          ODOO_SYNC_BACKOFF_MS: value
        })
      ).toEqual({ maxAttempts: 3, backoffMs: 30_000 });
    }
  });

  it("persists exponential delay including jitter and honors provider retry guidance", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const env = { ODOO_SYNC_BACKOFF_MS: "1000", ODOO_SYNC_MAX_ATTEMPTS: "4" };
    for (const attempt of [1, 2, 3]) {
      const outcome = deliveryOutcome(limited, attempt, env, now);
      expect(outcome).toMatchObject({
        status: "RETRYING",
        needsReview: false,
        externalRecordId: null,
        retryAt: new Date(now.getTime() + 1100 * 2 ** (attempt - 1))
      });
    }
    expect(deliveryOutcome({ ...limited, retryAfterMs: 120_000 }, 1, env, now).retryAt).toEqual(
      new Date(now.getTime() + 120_000)
    );
  });

  it.each([3, 4])("stops after exhaustion even on explicit attempt %s", (attempt) => {
    expect(deliveryOutcome(limited, attempt, {}, now)).toMatchObject({
      status: "FAILED",
      retryAt: null,
      needsReview: false,
      lastError: "ODOO_RATE_LIMITED"
    });
  });

  it.each([NaN, 86_400_001, -1])("does not guess an invalid Retry-After", (retryAfterMs) => {
    expect(deliveryOutcome({ ...limited, retryAfterMs }, 1, {}, now)).toMatchObject({
      status: "FAILED",
      retryAt: null,
      needsReview: true
    });
  });

  it.each([
    "",
    undefined,
    "SIM-0",
    "SIM-0001",
    "SIM--1",
    "SIM-1.2",
    "42",
    "undefined",
    "null",
    "false"
  ])("rejects invalid or nonsimulated external ID %s", (externalRecordId) => {
    expect(
      deliveryOutcome(
        {
          targetObject: "crm_lead",
          status: "success",
          retryable: false,
          externalRecordId
        },
        1,
        {},
        now
      )
    ).toMatchObject({
      status: "FAILED",
      externalRecordId: null,
      retryAt: null,
      needsReview: true
    });
  });

  it.each([
    { ...limited, message: "unknown private detail" },
    { ...limited, uncertain: true },
    { ...limited, message: "ODOO_CONFLICT" },
    { ...limited, externalRecordId: "SIM-456" }
  ])("quarantines contradictory results and conflicts", (result) => {
    const outcome = deliveryOutcome(result, 1, {}, now);
    expect(outcome).toMatchObject({ status: "FAILED", needsReview: true, retryAt: null });
    expect(outcome.externalRecordId).toBe(result.externalRecordId ?? null);
    expect(JSON.stringify(outcome)).not.toContain("private");
  });
});
