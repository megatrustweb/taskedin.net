import { BadRequestException, ConflictException, ForbiddenException } from "@nestjs/common";
import { Prisma } from "@taskedin/database/client";

type Db = Prisma.TransactionClient;
const missingMfa: Prisma.StaffUserWhereInput = {
  OR: [{ mfa: { is: null } }, { mfa: { is: { enabledAt: null } } }]
};

// Keep requirement changes, role assignment, role deletion and factor removal
// in one order, including before the first policy record exists. Always acquire
// this lock before role or staff row locks in a read-committed transaction.
export async function lockRolePolicy(tx: Db) {
  await tx.$queryRaw(Prisma.sql`SELECT 1 AS "locked" FROM pg_advisory_xact_lock(10745, 2)`);
  return requiredRoles(tx);
}
export async function requiredRoles(tx: Db) {
  const row = await tx.systemSecurityPolicy.findUnique({
    where: { id: "default" },
    select: { requiredMfaRoleIds: true }
  });
  return row?.requiredMfaRoleIds ?? [];
}

export async function enrollmentCoverage(db: Db) {
  const roles = await db.role.findMany({
    orderBy: [{ isSystem: "desc" }, { nameEn: "asc" }, { id: "asc" }],
    select: { id: true, nameAr: true, nameEn: true, _count: { select: { staff: true } } }
  });
  const grouped = await db.staffUser.groupBy({
    by: ["roleId"],
    where: missingMfa,
    _count: { _all: true }
  });
  const missing = new Map(grouped.map((r) => [r.roleId, r._count._all]));
  return roles.map(({ _count, ...role }) => ({
    ...role,
    total: _count.staff,
    missing: missing.get(role.id) ?? 0
  }));
}
function requireAllEnrolled(missing: number) {
  if (missing > 0)
    throw new ConflictException({
      code: "MFA_ROLE_MEMBERS_PENDING",
      missing,
      message: "All members of the selected roles must enable two-step verification first."
    });
}

export async function validateRolePolicy(
  tx: Db,
  actorId: string,
  verified: boolean,
  current: string[],
  selected?: string[]
) {
  if (selected === undefined) return current;
  if (current.length === selected.length && current.every((id) => selected.includes(id)))
    return current;
  if (
    !verified ||
    !(await tx.staffMfa.count({ where: { staffId: actorId, enabledAt: { not: null } } }))
  ) {
    throw new ForbiddenException({
      code: "MFA_ROLE_STEP_UP",
      message: "Enable two-step verification and confirm with a code first."
    });
  }
  if ((await tx.role.count({ where: { id: { in: selected } } })) !== selected.length) {
    throw new BadRequestException({
      code: "MFA_ROLE_UNAVAILABLE",
      message: "A selected role is unavailable."
    });
  }
  requireAllEnrolled(
    await tx.staffUser.count({ where: { roleId: { in: selected }, ...missingMfa } })
  );
  return selected;
}

export function roleRequired() {
  return new ConflictException({
    code: "MFA_ROLE_REQUIRED",
    message: "This role requires two-step verification."
  });
}

export async function checkRoleAssignment(
  tx: Db,
  required: string[],
  roleId: string,
  staffId?: string
) {
  if (!required.includes(roleId)) return;
  if (!staffId || !(await tx.staffMfa.count({ where: { staffId, enabledAt: { not: null } } }))) {
    throw new ConflictException({
      code: "MFA_STAFF_REQUIRED",
      message: "Enroll this staff member in two-step verification before granting that role."
    });
  }
}
export async function checkRoleRemoval(tx: Db, id: string, replacement?: string) {
  const required = await lockRolePolicy(tx);
  if (required.includes(id)) throw roleRequired();
  if (replacement && required.includes(replacement)) {
    requireAllEnrolled(await tx.staffUser.count({ where: { roleId: id, ...missingMfa } }));
  }
}
