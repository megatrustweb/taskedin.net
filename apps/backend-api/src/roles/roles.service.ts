import { ConflictException, Inject, Injectable } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import { AuditService } from "../audit/audit.service.js";
import { checkRoleRemoval } from "../system-security/role-enrollment.js";
import {
  assertCanAssignRole,
  assertCanGrantPermissions,
  assertCanMutateRole,
  loadGrantActor
} from "../common/authorization/grant-policy.js";
import { PrismaService } from "../database/prisma.service.js";
import type {
  CreateRoleDto,
  DeleteRoleDto,
  ListRolesQueryDto,
  UpdateRoleDto
} from "./dto/roles.dto.js";
import {
  assertExpectedRoleVersion,
  assertPermissionSelection,
  assertRolePermissionMutation
} from "./role-policy.js";
import {
  buildPermissionCatalogue,
  permissionKeysForModule,
  roleReadInclude,
  toAdminRole
} from "./role-read-model.js";
import {
  assertNamesAvailable,
  changedFields,
  generateAvailableRoleKey,
  lockAssignedStaffRows,
  lockRoleRows,
  normalizeDescription,
  normalizeNames,
  resolvePermissions,
  resolveReplacement,
  roleNotFound,
  roleResult,
  roleVersionConflict,
  withNameConflict
} from "./role-write-helpers.js";

@Injectable()
export class RolesService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async list(query: ListRolesQueryDto) {
    const where: Prisma.RoleWhereInput = {
      isSystem: query.kind === "SYSTEM" ? true : query.kind === "CUSTOM" ? false : undefined,
      staff:
        query.assignment === "ASSIGNED"
          ? { some: {} }
          : query.assignment === "UNASSIGNED"
            ? { none: {} }
            : undefined,
      permissions: query.module
        ? { some: { permission: { key: { in: permissionKeysForModule(query.module) } } } }
        : undefined,
      OR: query.search
        ? [
            { nameAr: { contains: query.search } },
            { nameEn: { contains: query.search, mode: "insensitive" } },
            { key: { contains: query.search, mode: "insensitive" } },
            { description: { contains: query.search, mode: "insensitive" } }
          ]
        : undefined
    };
    const [total, roles] = await this.prisma.$transaction([
      this.prisma.role.count({ where }),
      this.prisma.role.findMany({
        where,
        include: roleReadInclude,
        orderBy: [{ nameEn: "asc" }, { id: "asc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize
      })
    ]);
    return {
      items: roles.map(toAdminRole),
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.pageSize)
    };
  }

  async get(id: string) {
    const role = await this.prisma.role.findUnique({ where: { id }, include: roleReadInclude });
    if (!role) throw roleNotFound();
    return toAdminRole(role);
  }

  async catalog() {
    const permissions = await this.prisma.permission.findMany({
      select: { key: true },
      orderBy: { key: "asc" }
    });
    return buildPermissionCatalogue(permissions.map(({ key }) => key));
  }

  async create(dto: CreateRoleDto, actorId?: string) {
    assertPermissionSelection(dto.permissionKeys);
    return withNameConflict(() =>
      this.prisma.$transaction(async (transaction) => {
        assertCanGrantPermissions(await loadGrantActor(transaction, actorId), dto.permissionKeys);
        if (dto.sourceRoleId) {
          const source = await transaction.role.findUnique({
            where: { id: dto.sourceRoleId },
            select: { id: true }
          });
          if (!source) throw roleNotFound();
        }
        const names = normalizeNames(dto);
        await assertNamesAvailable(transaction, names.nameAr, names.nameEn);
        const permissions = await resolvePermissions(transaction, dto.permissionKeys);
        const key = await generateAvailableRoleKey(transaction, names.nameEn);
        const role = await transaction.role.create({
          data: {
            key,
            ...names,
            description: normalizeDescription(dto.description),
            isSystem: false
          }
        });
        if (permissions.length) {
          await transaction.rolePermission.createMany({
            data: permissions.map(({ id }) => ({ roleId: role.id, permissionId: id }))
          });
        }
        await this.audit.write(
          {
            actorId,
            action: "role.create",
            entityType: "Role",
            entityId: role.id,
            metadata: {
              sourceRoleId: dto.sourceRoleId,
              addedPermissionKeys: dto.permissionKeys
            }
          },
          transaction
        );
        return roleResult(role, dto.permissionKeys, 0);
      })
    );
  }

  async update(id: string, dto: UpdateRoleDto, actorId?: string) {
    assertPermissionSelection(dto.permissionKeys);
    return withNameConflict(() =>
      this.prisma.$transaction(async (transaction) => {
        const current = await transaction.role.findUnique({
          where: { id },
          include: roleReadInclude
        });
        if (!current) throw roleNotFound();
        assertExpectedRoleVersion(id, dto.expectedVersion, current.version);
        const actor = await loadGrantActor(transaction, actorId);
        assertCanMutateRole(actor, current);
        assertCanGrantPermissions(
          actor,
          current.permissions.map(({ permission }) => permission.key)
        );
        assertCanGrantPermissions(actor, dto.permissionKeys);
        assertRolePermissionMutation(current.key, dto.permissionKeys);
        const names = normalizeNames(dto);
        await assertNamesAvailable(transaction, names.nameAr, names.nameEn, id);
        const permissions = await resolvePermissions(transaction, dto.permissionKeys);
        const previousKeys = current.permissions.map(({ permission }) => permission.key);
        const updated = await transaction.role.updateMany({
          where: { id, version: dto.expectedVersion },
          data: {
            ...names,
            description: normalizeDescription(dto.description),
            version: { increment: 1 }
          }
        });
        if (updated.count !== 1) {
          throw roleVersionConflict(id, dto.expectedVersion);
        }
        await transaction.rolePermission.deleteMany({ where: { roleId: id } });
        if (permissions.length) {
          await transaction.rolePermission.createMany({
            data: permissions.map(({ id: permissionId }) => ({ roleId: id, permissionId }))
          });
        }
        const addedPermissionKeys = dto.permissionKeys.filter((key) => !previousKeys.includes(key));
        const removedPermissionKeys = previousKeys.filter(
          (key) => !dto.permissionKeys.includes(key as never)
        );
        await this.audit.write(
          {
            actorId,
            action: "role.update",
            entityType: "Role",
            entityId: id,
            metadata: {
              expectedVersion: dto.expectedVersion,
              finalVersion: dto.expectedVersion + 1,
              changedFields: changedFields(current, dto),
              addedPermissionKeys,
              removedPermissionKeys
            }
          },
          transaction
        );
        const refreshed = await transaction.role.findUnique({
          where: { id },
          include: roleReadInclude
        });
        if (!refreshed) throw roleNotFound();
        return toAdminRole(refreshed);
      })
    );
  }

  async deletePreview(id: string) {
    const role = await this.prisma.role.findUnique({
      where: { id },
      select: {
        id: true,
        key: true,
        isSystem: true,
        version: true,
        _count: { select: { staff: true } }
      }
    });
    if (!role) throw roleNotFound();
    const staff = await this.prisma.staffUser.findMany({
      where: { roleId: id },
      select: { id: true, displayName: true, status: true },
      orderBy: [{ displayName: "asc" }, { id: "asc" }],
      take: 25
    });
    return {
      id: role.id,
      key: role.key,
      isSystem: role.isSystem,
      version: role.version,
      assignedStaffCount: role._count.staff,
      staff
    };
  }

  async remove(id: string, dto: DeleteRoleDto, actorId?: string) {
    return this.prisma.$transaction(async (transaction) => {
      await checkRoleRemoval(transaction, id, dto.replacementRoleId);
      await lockRoleRows(transaction, [id, dto.replacementRoleId].filter(Boolean) as string[]);
      const role = await transaction.role.findUnique({ where: { id }, include: roleReadInclude });
      if (!role) throw roleNotFound();
      assertExpectedRoleVersion(id, dto.expectedVersion, role.version);
      if (role.isSystem) {
        throw new ConflictException({
          code: "ROLE_SYSTEM_PROTECTED",
          message: "System roles cannot be deleted."
        });
      }
      const actor = await loadGrantActor(transaction, actorId);
      await lockAssignedStaffRows(transaction, id);
      const assignedStaffCount = await transaction.staffUser.count({ where: { roleId: id } });
      const replacement = await resolveReplacement(
        transaction,
        id,
        assignedStaffCount,
        dto.replacementRoleId
      );
      if (replacement) assertCanAssignRole(actor, replacement);
      assertCanGrantPermissions(
        actor,
        role.permissions.map(({ permission }) => permission.key)
      );
      if (replacement) {
        await transaction.staffUser.updateMany({
          where: { roleId: id },
          data: {
            roleId: replacement.id,
            version: { increment: 1 },
            sessionVersion: { increment: 1 }
          }
        });
        await this.audit.write(
          {
            actorId,
            action: "role.staff_reassign",
            entityType: "Role",
            entityId: id,
            metadata: { nextRoleId: replacement.id, affectedCount: assignedStaffCount }
          },
          transaction
        );
      }
      await transaction.role.delete({ where: { id } });
      await this.audit.write(
        {
          actorId,
          action: "role.delete",
          entityType: "Role",
          entityId: id,
          metadata: { expectedVersion: dto.expectedVersion, affectedCount: assignedStaffCount }
        },
        transaction
      );
      return { id, assignedStaffCount, replacementRoleId: replacement?.id ?? null };
    });
  }
}
