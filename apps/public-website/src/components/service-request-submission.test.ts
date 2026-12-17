import type { PublicServiceRequestInput } from "@taskedin/shared-types-validation";
import { describe, expect, it, vi } from "vitest";

import { createContactIntent, runServiceRequestSubmission } from "./service-request-submission";

const payload: PublicServiceRequestInput = {
  country: "SA",
  email: "person@example.com",
  fullName: "Test Person",
  message: "This is a valid service request message.",
  requestTypeId: "request-type-1"
};

describe("runServiceRequestSubmission", () => {
  it("keeps one contact reference through transport and CAPTCHA retries, changing it after edits or success", () => {
    const intent = createContactIntent(() => crypto.randomUUID());
    const first = intent.prepare(payload);
    expect(intent.prepare({ ...payload, captchaToken: "renewed" }).idempotencyKey).toBe(
      first.idempotencyKey
    );
    const updated = { ...payload, city: "Cairo" };
    const second = intent.prepare(updated);
    expect(second.idempotencyKey).not.toBe(first.idempotencyKey);
    intent.clear();
    expect(intent.prepare(updated).idempotencyKey).not.toBe(second.idempotencyKey);
  });
  it("does not submit or emit analytics in preview mode", async () => {
    const submit = vi.fn();
    const track = vi.fn();

    await runServiceRequestSubmission("preview", payload, { submit, track });

    expect(submit).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
  });

  it("submits once and emits only the existing non-PII success event in live mode", async () => {
    const submit = vi.fn().mockResolvedValue(undefined);
    const track = vi.fn();

    await runServiceRequestSubmission("live", payload, { submit, track });

    expect(submit).toHaveBeenCalledOnce();
    expect(submit).toHaveBeenCalledWith(payload);
    expect(track).toHaveBeenCalledOnce();
    expect(track).toHaveBeenCalledWith("service_request_submit_success", {
      requestTypeSelected: true
    });
  });

  it("emits the existing failure event once and preserves the rejection", async () => {
    const failure = new Error("Unavailable");
    const submit = vi.fn().mockRejectedValue(failure);
    const track = vi.fn();

    await expect(runServiceRequestSubmission("live", payload, { submit, track })).rejects.toBe(
      failure
    );
    expect(track).toHaveBeenCalledOnce();
    expect(track).toHaveBeenCalledWith("service_request_submit_failure");
  });
});
