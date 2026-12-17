import {
  ForbiddenException,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { resolveDocumentFrameOrigins } from "@taskedin/shared-types-validation";
import type { StaffRequest } from "../../common/decorators/current-staff.decorator.js";

@Injectable()
export class PrivatePreviewOriginGuard implements CanActivate {
  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<StaffRequest>();
    if (request.sessionTransport === "bearer") return true;
    const origin = request.headers.origin;
    if (origin && URL.canParse(origin)) {
      // Apply the same exact LAN / loopback origin pairing as the authenticated editor.
      const { adminOrigin } = resolveDocumentFrameOrigins({
        adminSiteUrl: this.config.get<string>("ADMIN_SITE_URL"),
        publicSiteUrl: this.config.get<string>("PUBLIC_SITE_URL"),
        deploymentEnvironment: this.config.get<string>("APP_ENV"),
        requestHost: new URL(origin).host,
        target: "admin"
      });
      if (origin === adminOrigin) return true;
    }
    throw new ForbiddenException("Trusted Admin origin required.");
  }
}
