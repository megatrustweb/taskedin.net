import type { PopupLeadSubmissionInput } from "@taskedin/shared-types-validation";
import { describe, expect, it, vi } from "vitest";

import {
  createPopupLeadIdempotencyKeyStore,
  runPopupLeadSubmission
} from "./popup-lead-submission";

const input: PopupLeadSubmissionInput = {
  popupCampaignId: "11111111-1111-4111-8111-111111111111",
  campaignPublicRevision: 2,
  pageId: "22222222-2222-4222-8222-222222222222",
  language: "en",
  idempotencyKey: "33333333-3333-4333-8333-333333333333",
  firstName: "Test",
  lastName: "Person",
  phone: "+20 100 000 0000",
  email: "person@example.com",
  companyName: "Taskedin",
  role: "Manager"
};

describe("runPopupLeadSubmission", () => {
  it("reuses the UUID across retries and regenerates only after success", () => {
    const generate = vi
      .fn()
      .mockReturnValueOnce("33333333-3333-4333-8333-333333333333")
      .mockReturnValueOnce("55555555-5555-4555-8555-555555555555");
    const keys = createPopupLeadIdempotencyKeyStore(generate);
    expect(keys.current()).toBe("33333333-3333-4333-8333-333333333333");
    expect(keys.current()).toBe("33333333-3333-4333-8333-333333333333");
    expect(generate).toHaveBeenCalledOnce();
    keys.markSucceeded();
    expect(keys.current()).toBe("55555555-5555-4555-8555-555555555555");
  });

  it("completes preview locally without any public mutation", async () => {
    const submit = vi.fn();
    await expect(runPopupLeadSubmission({ mode: "preview" }, submit)).resolves.toBeNull();
    expect(submit).not.toHaveBeenCalled();
  });

  it("submits a live lead exactly once and returns the safe receipt", async () => {
    const receipt = {
      id: "44444444-4444-4444-8444-444444444444",
      status: "NEW" as const,
      createdAt: "2026-09-29T20:00:00.000Z"
    };
    const submit = vi.fn().mockResolvedValue(receipt);
    await expect(runPopupLeadSubmission({ mode: "live", input }, submit)).resolves.toEqual(receipt);
    expect(submit).toHaveBeenCalledOnce();
    expect(submit).toHaveBeenCalledWith(input);
  });
});
