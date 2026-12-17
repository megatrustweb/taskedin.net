import { Controller, Get, Inject, ServiceUnavailableException } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Public } from "../common/decorators/permissions.decorator.js";
import { ReadinessService } from "./readiness.service.js";

@ApiTags("health")
@Controller("health")
export class HealthController {
  constructor(@Inject(ReadinessService) private readonly readiness: ReadinessService) {}

  @Public()
  @Get()
  getHealth() {
    return { service: "backend-api", status: "ok", phase: "phase-2" };
  }

  @Public()
  @Get("ready")
  async getReadiness() {
    if (!(await this.readiness.isReady())) {
      throw new ServiceUnavailableException("Service is not ready");
    }
    return { service: "backend-api", status: "ready" };
  }
}
