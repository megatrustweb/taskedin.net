import { BadRequestException, ConflictException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { AuthLoginRateLimitException } from "../../auth/login-protection.exception.js";
import { AllExceptionsFilter } from "./all-exceptions.filter.js";

function harness() {
  const json = vi.fn();
  const response = { json, setHeader: vi.fn(), status: vi.fn().mockReturnThis() };
  const host = {
    switchToHttp: () => ({ getResponse: () => response })
  };
  return { host: host as never, json, response };
}

describe("AllExceptionsFilter", () => {
  it("preserves intentional structured HttpException fields", () => {
    const { host, json, response } = harness();
    const conflicts = [{ campaignId: "campaign-1", nameAr: "حملة", nameEn: "Campaign" }];

    new AllExceptionsFilter().catch(
      new ConflictException({
        code: "POPUP_TARGET_CONFLICT",
        message: "Another active popup conflicts.",
        conflicts
      }),
      host
    );

    expect(response.status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: "POPUP_TARGET_CONFLICT",
        conflicts,
        message: "Another active popup conflicts.",
        statusCode: 409,
        timestamp: expect.any(String)
      })
    );
  });

  it("keeps unknown exceptions generic", () => {
    const { host, json } = harness();
    new AllExceptionsFilter().catch(new Error("database secret"), host);

    expect(json).toHaveBeenCalledWith({
      message: "An unexpected error occurred. Please contact support if the issue persists.",
      statusCode: 500,
      timestamp: expect.any(String)
    });
  });

  it("preserves safe structured validation issues", () => {
    const { host, json, response } = harness();
    const issues = [{ code: "REQUIRED", path: "titleAr" }];

    new AllExceptionsFilter().catch(
      new BadRequestException({
        code: "VALIDATION_FAILED",
        message: "Review the highlighted fields.",
        issues
      }),
      host
    );

    expect(response.status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      code: "VALIDATION_FAILED",
      issues,
      message: "Review the highlighted fields.",
      statusCode: 400,
      timestamp: expect.any(String)
    });
  });

  it("sets the integer Retry-After header for the bounded login 429", () => {
    const { host, json, response } = harness();
    new AllExceptionsFilter().catch(new AuthLoginRateLimitException(60_001), host);

    expect(response.setHeader).toHaveBeenCalledWith("Retry-After", "61");
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: "AUTH_LOGIN_RATE_LIMITED",
        retryAfterSeconds: 61,
        statusCode: 429
      })
    );
  });
});
