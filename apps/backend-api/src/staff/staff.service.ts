import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Optional
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Prisma, StaffStatus } from "@taskedin/database/client";
import argon2 from "argon2";
import { AuditService } from "../audit/audit.service.js";
import { PrismaService } from "../database/prisma.service.js";
import {
  assertCanAssignRole,
  assertCanChangeStaffStatus,
  loadGrantActor
} from "../common/authorization/grant-policy.js";
import type {
  CreateStaffDto,
  ListStaffQueryDto,
  StaffStatusMutationDto,
  UpdateStaffDto
} from "./dto/staff.dto.js";
import {
  assertNotSelfStatusChange,
  assertStaffEditable,
  assertStaffLifecycleAction,
  assertStaffTransition,
  assertStaffVersion,
  inferStaffLifecycleAction,
  normalizeStaffEmail,
  normalizeStaffName,
  staffStatusAuditAction,
  type StaffLifecycleAction
} from "./staff-policy.js";
import { staffReadSelect, toAdminStaff } from "./staff-read-model.js";
import { StaffInvitations } from "../system-mail/staff-invitations.js";
import { SecurityPolicy } from "../system-security/security-policy.js";
import { checkRoleAssignment, lockRolePolicy } from "../system-security/role-enrollment.js";
import {
  assertAnotherActiveSuperAdmin,
  lockSuperAdminScope,
  lockTargetStaff,
  roleNotFound,
  staffNotFound,
  staffVersionConflict,
  withStaffEmailConflict
} from "./staff-write-helpers.js";

@Injectable()
export class StaffService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Optional() @Inject(ConfigService) private readonly config?: ConfigService,
    @Inject(StaffInvitations) private readonly invites?: StaffInvitations,
    @Inject(SecurityPolicy) private readonly security?: SecurityPolicy
  ) {}

  async list(query: ListStaffQueryDto) {
    const where: Prisma.StaffUserWhereInput = {
      status: query.status ?? { not: "ARCHIVED" },
      roleId: query.roleId,
      role: query.roleKind ? { isSystem: query.roleKind === "SYSTEM" } : undefined,
      lastLoginAt:
        query.lastLogin === "HAS_LOGIN"
          ? { not: null }
          : query.lastLogin === "NEVER_LOGGED_IN"
            ? null
            : undefined,
      createdAt:
        query.createdFrom || query.createdTo
          ? {
              gte: query.createdFrom ? new Date(query.createdFrom) : undefined,
              lte: query.createdTo ? new Date(query.createdTo) : undefined
            }
          : undefined,
      OR: query.search
        ? [
            { displayName: { contains: query.search, mode: "insensitive" } },
            { email: { contains: query.search, mode: "insensitive" } }
          ]
        : undefined
    };
    const [total, staff] = await this.prisma.$transaction([
      this.prisma.staffUser.count({ where }),
      this.prisma.staffUser.findMany({
        where,
        select: staffReadSelect,
        orderBy: [{ [query.sortBy]: query.sortDirection }, { id: "asc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize
      })
    ]);
    // Restrict the setup check to disabled accounts on this page. Never load password hashes.
    const disabledIds = staff.filter((item) => item.status === "DISABLED").map((item) => item.id);
    const pending = disabledIds.length
      ? await this.prisma.staffUser.findMany({
          where: { id: { in: disabledIds }, status: "DISABLED", passwordHash: null },
          select: { id: true }
        })
      : [];
    const pendingIds = new Set(pending.map((item) => item.id));
    return {
      items: staff.map((item) => ({
        ...toAdminStaff(item),
        ...(pendingIds.has(item.id) ? { setupPending: true } : {})
      })),
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.pageSize)
    };
  }

  async get(id: string) {
    const staff = await this.prisma.staffUser.findUnique({
      where: { id },
      select: staffReadSelect
    });
    if (!staff) throw staffNotFound();
    return toAdminStaff(staff);
  }

  roleOptions() {
    return this.prisma.role.findMany({
      select: { id: true, key: true, nameAr: true, nameEn: true, isSystem: true },
      orderBy: [{ isSystem: "desc" }, { nameEn: "asc" }, { id: "asc" }]
    });
  }

  async create(dto: CreateStaffDto, actorId?: string) {
    const canDeliverSetup =
      !dto.temporaryPassword &&
      this.config?.get<string>("MAIL_TRANSPORT") === "smtp" &&
      (await this.invites?.available());
    if (!dto.temporaryPassword && !canDeliverSetup) {
      throw new BadRequestException({
        code: "STAFF_CREDENTIAL_SETUP_REQUIRED",
        message: "Provide a temporary password while setup-email delivery is unavailable."
      });
    }
    if (dto.temporaryPassword) await this.security?.checkPassword(dto.temporaryPassword);
    const passwordHash = dto.temporaryPassword
      ? await argon2.hash(dto.temporaryPassword)
      : undefined;
    const staff = await withStaffEmailConflict(() =>
      this.prisma.$transaction(async (transaction) => {
        const required = await lockRolePolicy(transaction);
        const actor = await loadGrantActor(transaction, actorId);
        const role = await transaction.role.findUnique({
          where: { id: dto.roleId },
          include: { permissions: { include: { permission: true } } }
        });
        if (!role) throw roleNotFound();
        assertCanAssignRole(actor, role);
        await checkRoleAssignment(transaction, required, role.id);
        const created = await transaction.staffUser.create({
          data: {
            email: normalizeStaffEmail(dto.email),
            displayName: normalizeStaffName(dto.displayName),
            passwordHash,
            roleId: role.id,
            status: passwordHash ? "ACTIVE" : "DISABLED"
          },
          select: staffReadSelect
        });
        await this.audit.write(
          {
            actorId,
            action: "staff.create",
            entityType: "StaffUser",
            entityId: created.id,
            metadata: { nextRoleId: role.id }
          },
          transaction
        );
        return toAdminStaff(created);
      })
    );
    if (!passwordHash) {
      try {
        await this.invites!.send(staff, actorId);
      } catch {
        throw new BadRequestException({
          code: "STAFF_INVITATION_PENDING",
          message: "Staff account created but invitation delivery failed."
        });
      }
    }
    return staff;
  }

  async update(id: string, dto: UpdateStaffDto, actorId?: string) {
    return withStaffEmailConflict(() =>
      this.prisma.$transaction(async (transaction) => {
        const required = await lockRolePolicy(transaction);
        const initial = await transaction.staffUser.findUnique({
          where: { id },
          select: { ...staffReadSelect, sessionVersion: true }
        });
        if (!initial) throw staffNotFound();
        assertStaffEditable(initial.status);
        assertStaffVersion(id, dto.expectedVersion, initial.version);
        const actor = await loadGrantActor(transaction, actorId);
        const nextRole = await transaction.role.findUnique({
          where: { id: dto.roleId },
          include: { permissions: { include: { permission: true } } }
        });
        if (!nextRole) throw roleNotFound();
        if (initial.roleId !== nextRole.id) {
          assertCanAssignRole(actor, nextRole);
          await checkRoleAssignment(transaction, required, nextRole.id, id);
        }
        const removesActiveSuperAdmin =
          initial.status === "ACTIVE" &&
          initial.role.key === "super_admin" &&
          nextRole.key !== "super_admin";
        if (removesActiveSuperAdmin) await lockSuperAdminScope(transaction);
        await lockTargetStaff(transaction, id);
        const current = await transaction.staffUser.findUnique({
          where: { id },
          select: { ...staffReadSelect, sessionVersion: true }
        });
        if (!current) throw staffNotFound();
        assertStaffEditable(current.status);
        assertStaffVersion(id, dto.expectedVersion, current.version);
        if (removesActiveSuperAdmin) await assertAnotherActiveSuperAdmin(transaction);
        const email = normalizeStaffEmail(dto.email);
        const displayName = normalizeStaffName(dto.displayName);
        const accessChanged = current.roleId !== nextRole.id || current.email !== email;
        const result = await transaction.staffUser.updateMany({
          where: { id, version: dto.expectedVersion },
          data: {
            email,
            displayName,
            roleId: nextRole.id,
            version: { increment: 1 },
            sessionVersion: accessChanged ? { increment: 1 } : undefined
          }
        });
        if (result.count !== 1) throw staffVersionConflict(id, dto.expectedVersion);
        await this.writeUpdateAudits(
          transaction,
          current,
          { email, displayName, roleId: nextRole.id },
          actorId
        );
        return this.reload(transaction, id);
      })
    );
  }

  async changeStatus(
    id: string,
    nextStatus: StaffStatus,
    dto: StaffStatusMutationDto,
    actorId?: string,
    requestedAction?: StaffLifecycleAction
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const initial = await transaction.staffUser.findUnique({
        where: { id },
        select: { ...staffReadSelect, sessionVersion: true }
      });
      if (!initial) throw staffNotFound();
      assertNotSelfStatusChange(id, actorId, nextStatus);
      const actor = await loadGrantActor(transaction, actorId);
      assertCanChangeStaffStatus(actor, initial);
      assertStaffVersion(id, dto.expectedVersion, initial.version);
      assertStaffTransition(initial.status, nextStatus);
      const action = requestedAction ?? inferStaffLifecycleAction(initial.status, nextStatus);
      assertStaffLifecycleAction(initial.status, nextStatus, action);
      const removesActiveSuperAdmin =
        initial.status === "ACTIVE" &&
        initial.role.key === "super_admin" &&
        nextStatus !== "ACTIVE";
      if (removesActiveSuperAdmin) await lockSuperAdminScope(transaction);
      await lockTargetStaff(transaction, id);
      const current = await transaction.staffUser.findUnique({
        where: { id },
        select: { ...staffReadSelect, sessionVersion: true }
      });
      if (!current) throw staffNotFound();
      assertStaffVersion(id, dto.expectedVersion, current.version);
      assertStaffTransition(current.status, nextStatus);
      assertStaffLifecycleAction(current.status, nextStatus, action);
      if (removesActiveSuperAdmin) await assertAnotherActiveSuperAdmin(transaction);
      const result = await transaction.staffUser.updateMany({
        where: {
          id,
          version: dto.expectedVersion,
          ...(nextStatus === "ACTIVE" ? { passwordHash: { not: null } } : {})
        },
        data: {
          status: nextStatus,
          version: { increment: 1 },
          sessionVersion: { increment: 1 }
        }
      });
      // The target is locked and its version was checked above. Only acceptance may finish setup.
      if (result.count === 0 && nextStatus === "ACTIVE") {
        throw new ConflictException({
          code: "STAFF_SETUP_REQUIRED",
          message: "This staff member must accept the invitation before activation."
        });
      }
      if (result.count !== 1) throw staffVersionConflict(id, dto.expectedVersion);
      await this.audit.write(
        {
          actorId,
          action: staffStatusAuditAction(current.status, nextStatus),
          entityType: "StaffUser",
          entityId: id,
          metadata: {
            expectedVersion: dto.expectedVersion,
            finalVersion: dto.expectedVersion + 1,
            fromStatus: current.status,
            toStatus: nextStatus
          }
        },
        transaction
      );
      return this.reload(transaction, id);
    });
  }

  private async reload(transaction: Prisma.TransactionClient, id: string) {
    const staff = await transaction.staffUser.findUnique({
      where: { id },
      select: staffReadSelect
    });
    if (!staff) throw staffNotFound();
    return toAdminStaff(staff);
  }

  private async writeUpdateAudits(
    transaction: Prisma.TransactionClient,
    current: { id: string; roleId: string; email: string; displayName: string; version: number },
    next: { roleId: string; email: string; displayName: string },
    actorId?: string
  ) {
    const changedFields = (["email", "displayName", "roleId"] as const).filter(
      (field) => current[field] !== next[field]
    );
    await this.audit.write(
      {
        actorId,
        action: "staff.update",
        entityType: "StaffUser",
        entityId: current.id,
        metadata: {
          expectedVersion: current.version,
          finalVersion: current.version + 1,
          changedFields
        }
      },
      transaction
    );
    if (current.roleId !== next.roleId) {
      await this.audit.write(
        {
          actorId,
          action: "staff.role_change",
          entityType: "StaffUser",
          entityId: current.id,
          metadata: { previousRoleId: current.roleId, nextRoleId: next.roleId }
        },
        transaction
      );
    }
  }
}
