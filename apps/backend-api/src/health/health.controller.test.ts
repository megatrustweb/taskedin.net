import { ServiceUnavailableException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { HealthController } from "./health.controller.js";
import { ReadinessService } from "./readiness.service.js";

describe("HealthController", () => {
  it("returns the backend health payload", () => {
    expect(new HealthController({ isReady: vi.fn() } as never).getHealth()).toEqual({
      service: "backend-api",
      status: "ok",
      phase: "phase-2"
    });
  });

  it("returns readiness without exposing dependency details", async () => {
    const readyController = new HealthController({
      isReady: vi.fn().mockResolvedValue(true)
    } as never);
    await expect(readyController.getReadiness()).resolves.toEqual({
      service: "backend-api",
      status: "ready"
    });

    const sensitiveFailure = "postgresql://user:secret@private-db";
    const readiness = new ReadinessService(
      { probe: vi.fn().mockRejectedValue(new Error(sensitiveFailure)) },
      vi.fn(),
      undefined
    );
    const unavailableController = new HealthController(readiness);
    const error = await unavailableController.getReadiness().catch((caught: unknown) => caught);
    expect(error).toEqual(new ServiceUnavailableException("Service is not ready"));
    expect(JSON.stringify(error)).not.toContain(sensitiveFailure);
  });
});
