import { Inject, Injectable, type CanActivate, type ExecutionContext } from "@nestjs/common";
import type { StaffRequest } from "../common/decorators/current-staff.decorator.js";
import { PrismaService } from "../database/prisma.service.js";

@Injectable()
export class StaffTargetGuard implements CanActivate {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}
  async canActivate(context: ExecutionContext) {
    const { method, staff, params } = context.switchToHttp().getRequest<StaffRequest>();
    if (method !== "PATCH" || staff?.role?.key === "super_admin") return true;
    if (!staff || typeof params.id !== "string") return false;
    const target = await this.prisma.staffUser.findUnique({
      where: { id: params.id },
      select: {
        role: {
          select: { key: true, permissions: { select: { permission: { select: { key: true } } } } }
        }
      }
    });
    if (!target) return true;
    return (
      target.role.key !== "super_admin" &&
      target.role.permissions.every(({ permission }) => staff.permissions.includes(permission.key))
    );
  }
}
