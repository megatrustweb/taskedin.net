import type { CanActivate, ExecutionContext } from "@nestjs/common";
import { ForbiddenException, Inject, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PERMISSIONS_KEY } from "../decorators/permissions.decorator.js";
import type { StaffRequest } from "../decorators/current-staff.decorator.js";
import { hasRequiredPermissions } from "./permission-utils.js";

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass()
    ]);
    if (!required?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<StaffRequest>();
    const allowed = hasRequiredPermissions(request.staff?.permissions ?? [], required);
    if (!allowed) {
      throw new ForbiddenException("Missing required permission.");
    }
    return true;
  }
}
