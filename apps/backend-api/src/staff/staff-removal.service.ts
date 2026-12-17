import { ConflictException, ForbiddenException, Inject, Injectable } from "@nestjs/common";
import { AuditService } from "../audit/audit.service.js";
import { assertCanAssignRole, loadGrantActor } from "../common/authorization/grant-policy.js";
import { PrismaService } from "../database/prisma.service.js";
import { assertStaffVersion } from "./staff-policy.js";
import {
  lockSuperAdminScope,
  lockTargetStaff,
  staffNotFound,
  staffVersionConflict
} from "./staff-write-helpers.js";

@Injectable()
export class StaffRemovalService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async remove(id: string, expectedVersion: number, actorId: string) {
    if (!actorId || actorId === id)
      throw new ForbiddenException({
        code: "STAFF_DELETE_SELF",
        message: "You cannot delete your own account."
      });
    return this.prisma.$transaction(async (tx) => {
      await lockSuperAdminScope(tx);
      await lockTargetStaff(tx, id);
      const actor = await loadGrantActor(tx, actorId);
      if (
        !actor.permissionKeys.has("staff.read") ||
        !actor.permissionKeys.has("staff.delete") ||
        !actor.permissionKeys.has("staff.write")
      )
        throw new ForbiddenException();
      const target = await tx.staffUser.findUnique({
        where: { id },
        select: {
          version: true,
          status: true,
          roleId: true,
          role: {
            select: {
              key: true,
              permissions: { select: { permission: { select: { key: true } } } }
            }
          }
        }
      });
      if (!target) throw staffNotFound();
      assertCanAssignRole(actor, target.role);
      assertStaffVersion(id, expectedVersion, target.version);
      if (target.status !== "ARCHIVED")
        throw new ConflictException({
          code: "STAFF_ARCHIVE_REQUIRED",
          message: "Archive the account before deletion."
        });
      if (
        target.role.key === "super_admin" &&
        !(await tx.staffUser.count({ where: { status: "ACTIVE", role: { key: "super_admin" } } }))
      ) {
        throw new ConflictException({
          code: "LAST_ACTIVE_SUPER_ADMIN",
          message: "An active Super Admin is required."
        });
      }
      const deleted = await tx.staffUser.deleteMany({
        where: { id, version: expectedVersion, status: "ARCHIVED" }
      });
      if (deleted.count !== 1) throw staffVersionConflict(id, expectedVersion);
      await this.audit.write(
        {
          actorId,
          action: "staff.delete",
          entityType: "StaffUser",
          entityId: id,
          metadata: { previousRoleId: target.roleId, fromStatus: target.status }
        },
        tx
      );
      return { id };
    });
  }
}
