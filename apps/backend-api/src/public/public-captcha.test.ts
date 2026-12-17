import { BadRequestException, ServiceUnavailableException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { PublicReadCacheService } from "../common/cache/public-read-cache.service.js";
import type { CaptchaVerifier, CaptchaVerificationResult } from "./captcha/captcha-verifier.js";
import { PublicController } from "./public.controller.js";
import { PublicService } from "./public.service.js";

const dto = {
  captchaToken: "arbitrary-non-empty-text",
  country: "EG",
  email: "team@example.test",
  fullName: "Taskedin Team",
  message: "Please help us evaluate Taskedin for our operations team.",
  requestTypeId: "550e8400-e29b-41d4-a716-446655440000"
};

function createHarness(result: CaptchaVerificationResult) {
  const transaction = vi.fn();
  const captchaVerifier = {
    enabled: true,
    publicConfig: {
      action: "service_request",
      provider: "turnstile",
      siteKey: "public-site-key"
    },
    verify: vi.fn().mockResolvedValue(result)
  } as unknown as CaptchaVerifier;
  const service = new PublicService(
    {
      requestType: { findFirst: vi.fn().mockResolvedValue({ id: dto.requestTypeId }) },
      $transaction: transaction
    } as unknown as ConstructorParameters<typeof PublicService>[0],
    { enqueueSyncJob: vi.fn() } as unknown as ConstructorParameters<typeof PublicService>[1],
    { resolveForPage: vi.fn() } as unknown as ConstructorParameters<typeof PublicService>[2],
    new PublicReadCacheService(),
    captchaVerifier
  );
  return { captchaVerifier, service, transaction };
}

describe("public service request CAPTCHA boundary", () => {
  it("does not accept a stale form when verification has just become required", async () => {
    const { captchaVerifier, service, transaction } = createHarness({ status: "verified" });
    const verify = vi.fn().mockResolvedValue({ status: "rejected" });
    captchaVerifier.resolve = vi.fn().mockResolvedValue({
      enabled: true,
      publicConfig: captchaVerifier.publicConfig,
      verify
    });
    await expect(service.createServiceRequest({ ...dto, captchaToken: undefined })).rejects.toThrow(
      BadRequestException
    );
    await expect(service.createServiceRequest(dto)).rejects.toThrow(BadRequestException);
    expect(captchaVerifier.resolve).toHaveBeenCalledTimes(2);
    expect(verify).toHaveBeenCalledOnce();
    expect(captchaVerifier.verify).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });
  it("reports missing server configuration before persisting any request", async () => {
    const { captchaVerifier, service, transaction } = createHarness({ status: "verified" });
    captchaVerifier.resolve = vi.fn().mockResolvedValue({
      enabled: true,
      publicConfig: { provider: "unavailable" },
      verify: vi.fn()
    });
    await expect(service.createServiceRequest(dto)).rejects.toThrow(ServiceUnavailableException);
    expect(transaction).not.toHaveBeenCalled();
  });
  it("rejects arbitrary non-empty CAPTCHA text before any database write", async () => {
    const { captchaVerifier, service, transaction } = createHarness({ status: "rejected" });

    await expect(service.createServiceRequest(dto, "203.0.113.10")).rejects.toBeInstanceOf(
      BadRequestException
    );
    expect(captchaVerifier.verify).toHaveBeenCalledWith({
      remoteIp: "203.0.113.10",
      token: dto.captchaToken
    });
    expect(transaction).not.toHaveBeenCalled();
  });

  it("returns one generic retryable error when provider verification is unavailable", async () => {
    const { service, transaction } = createHarness({ status: "unavailable" });

    await expect(service.createServiceRequest(dto)).rejects.toMatchObject(
      new ServiceUnavailableException("Unable to verify the request. Please try again.")
    );
    expect(transaction).not.toHaveBeenCalled();
  });

  it("requires a token when configured without calling the provider", async () => {
    const { captchaVerifier, service, transaction } = createHarness({ status: "verified" });

    await expect(
      service.createServiceRequest({ ...dto, captchaToken: undefined })
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(captchaVerifier.verify).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });
});

describe("PublicController CAPTCHA source forwarding", () => {
  it("forwards only the trusted request IP to verification", async () => {
    const createServiceRequest = vi.fn().mockResolvedValue({ id: "request-1" });
    const controller = new PublicController({
      createServiceRequest
    } as unknown as PublicService);

    await controller.createServiceRequest(dto, { ip: "198.51.100.7" } as never);

    expect(createServiceRequest).toHaveBeenCalledWith(dto, "198.51.100.7");
  });
});
