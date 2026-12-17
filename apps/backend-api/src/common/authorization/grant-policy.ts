import { ForbiddenException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";

export interface GrantActor {
  id: string;
  permissionKeys: ReadonlySet<string>;
  roleKey: string;
}

export async function loadGrantActor(
  transaction: Prisma.TransactionClient,
  actorId?: string
): Promise<GrantActor> {
  if (!actorId) {
    throw forbidden("AUTH_ACTOR_REQUIRED", "An authenticated staff account is required.");
  }
  const actor = await transaction.staffUser.findUnique({
    where: { id: actorId },
    select: {
      id: true,
      status: true,
      role: {
        select: {
          key: true,
          permissions: { select: { permission: { select: { key: true } } } }
        }
      }
    }
  });
  if (!actor || actor.status !== "ACTIVE") {
    throw forbidden("AUTH_ACTOR_INVALID", "The authenticated staff account is unavailable.");
  }
  return {
    id: actor.id,
    permissionKeys: new Set(actor.role.permissions.map(({ permission }) => permission.key)),
    roleKey: actor.role.key
  };
}

export function assertCanAssignRole(
  actor: GrantActor,
  role: { key: string; permissions?: Array<{ permission: { key: string } }> }
): void {
  if (actor.roleKey === "super_admin") return;
  if (role.key === "super_admin") {
    throw forbidden(
      "ROLE_ASSIGNMENT_FORBIDDEN",
      "Only a Super Admin can assign the Super Admin role."
    );
  }
  assertCanGrantPermissions(
    actor,
    (role.permissions ?? []).map(({ permission }) => permission.key)
  );
}

export function assertCanGrantPermissions(
  actor: GrantActor,
  permissionKeys: readonly string[]
): void {
  if (actor.roleKey === "super_admin") return;
  if (permissionKeys.every((key) => actor.permissionKeys.has(key))) return;
  throw forbidden(
    "PERMISSION_GRANT_FORBIDDEN",
    "A role cannot grant permissions outside your effective access."
  );
}

export function assertCanMutateRole(
  actor: GrantActor,
  role: { isSystem: boolean; key: string }
): void {
  if (!role.isSystem || actor.roleKey === "super_admin") return;
  throw forbidden("SYSTEM_ROLE_MUTATION_FORBIDDEN", "Only a Super Admin can change a system role.");
}

export function assertCanChangeStaffStatus(
  actor: GrantActor,
  target: { role: { key: string } }
): void {
  if (target.role.key !== "super_admin" || actor.roleKey === "super_admin") return;
  throw forbidden(
    "SUPER_ADMIN_STATUS_FORBIDDEN",
    "Only a Super Admin can change another Super Admin account."
  );
}

function forbidden(code: string, message: string): ForbiddenException {
  return new ForbiddenException({ code, message });
}
