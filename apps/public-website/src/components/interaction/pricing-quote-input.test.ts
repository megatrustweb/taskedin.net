import { afterEach, describe, expect, it, vi } from "vitest";
import { publicPricingQuoteSchema } from "@taskedin/shared-types-validation";

import { submitPricingQuote } from "../../lib/public-form-api-client";
import { runServiceRequestSubmission } from "../service-request-submission";
import { createQuoteSubmission } from "./pricing-quote-input";

function quoteFields() {
  const form = new FormData();
  form.set("country", "EG");
  form.set("email", "sales@example.test");
  form.set("fullName", "Sample Person");
  form.set("companyName", "Example Team");
  form.set("phone", "+20 (10) 1234-5678");
  form.set("teamSize", "10");
  form.append("pricingModuleIds", "tasks");
  form.append("pricingModuleIds", "time");
  form.set("requestTypeId", "forged-id");
  return form;
}

function quoteInput() {
  const parsed = createQuoteSubmission().parse(quoteFields(), "plan-one", "");
  if (!parsed.success) throw new Error("Valid quote fixture failed");
  return parsed.data;
}

afterEach(() => vi.unstubAllGlobals());

describe("pricing quote requests", () => {
  it("accepts a preselected plan and multiple modules without client routing or message", () => {
    const data = quoteInput();
    expect(publicPricingQuoteSchema.parse(data)).toMatchObject({
      pricingPlanId: "plan-one",
      pricingModuleIds: ["tasks", "time"],
      teamSize: 10
    });
    expect(data).not.toHaveProperty("requestTypeId");
    expect(data).not.toHaveProperty("message");
  });

  it("rejects malformed form details before submission", () => {
    const form = quoteFields();
    form.set("phone", "foo");
    form.set("teamSize", "0");
    expect(createQuoteSubmission().parse(form, "plan-one", "")).toMatchObject({
      success: false,
      invalidFields: ["phone", "teamSize"]
    });
  });

  it("keeps a UUID through failures and CAPTCHA rotation, and renews it on edit or success", () => {
    const request = createQuoteSubmission();
    const form = quoteFields();
    const key = (token: string) => {
      const parsed = request.parse(form, "plan-one", token);
      if (!parsed.success) throw new Error("Valid quote fixture failed");
      return parsed.data.idempotencyKey;
    };
    const first = key("first-token");
    expect(key("second-token")).toEqual(first);
    form.set("message", "New details");
    const second = key("");
    expect(second).not.toEqual(first);
    request.clear();
    expect(key("")).not.toEqual(second);
  });

  it("generates a valid v4 key even on local HTTP origins without randomUUID", () => {
    vi.stubGlobal("crypto", { getRandomValues: crypto.getRandomValues.bind(crypto) });
    expect(publicPricingQuoteSchema.safeParse(quoteInput()).success).toBe(true);
  });

  it("keeps preview requests local and sends no analytics", async () => {
    const submit = vi.fn();
    const track = vi.fn();
    await runServiceRequestSubmission("preview", quoteInput(), { submit, track });
    expect(submit).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
  });

  it("posts the configured plan exactly once and accepts only a valid receipt", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ id: "ref-1" }))
      .mockResolvedValueOnce(Response.json({ id: "" }));
    vi.stubGlobal("fetch", fetchMock);
    const track = vi.fn();
    const data = quoteInput();
    await expect(
      runServiceRequestSubmission("live", data, { submit: submitPricingQuote, track })
    ).resolves.toEqual({ id: "ref-1" });
    expect(track).toHaveBeenCalledWith("service_request_submit_success", {
      requestTypeSelected: true
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/public\/forms\/service-request$/),
      expect.objectContaining({
        body: JSON.stringify(data),
        method: "POST",
        signal: expect.any(AbortSignal)
      })
    );
    await expect(submitPricingQuote(data)).rejects.toThrow();
  });
});
