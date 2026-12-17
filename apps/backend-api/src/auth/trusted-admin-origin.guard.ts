import type { CanActivate, ExecutionContext } from "@nestjs/common";
import { ForbiddenException, Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { StaffRequest } from "../common/decorators/current-staff.decorator.js";

@Injectable()
export class TrustedAdminOriginGuard implements CanActivate {
  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<StaffRequest>();
    if (request.sessionTransport === "bearer") return true;

    const configured = this.config.getOrThrow<string>("ADMIN_SITE_URL");
    const trusted = new URL(configured);
    const origin = request.headers.origin;
    if (origin === trusted.origin) return true;

    // Local devices and this computer can share one development instance.
    // Never trust the public site's origin or derive an alias from request headers.
    // appEnvironmentSchema normalizes "local" to "development" before this guard runs.
    if (origin && trusted.port && this.config.getOrThrow<string>("APP_ENV") === "development") {
      const loopback = ["localhost", "127.0.0.1", "[::1]"].some(
        (host) => origin === trusted.protocol + "//" + host + ":" + trusted.port
      );
      const allowed = this.config
        .getOrThrow<string>("CORS_ORIGINS")
        .split(",")
        .map((item) => item.trim());
      if (loopback && allowed.includes(origin)) return true;
    }
    throw new ForbiddenException({
      code: "ADMIN_ORIGIN_REQUIRED",
      message: "Trusted Admin origin required."
    });
  }
}
