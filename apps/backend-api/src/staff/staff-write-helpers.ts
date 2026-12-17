import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { Prisma } from "@taskedin/database/client";

export async function lockTargetStaff(transaction: Prisma.TransactionClient, id: string) {
  await transaction.$queryRaw(
    Prisma.sql`SELECT "id" FROM "StaffUser" WHERE "id" = ${id} FOR UPDATE`
  );
}

export async function lockSuperAdminScope(transaction: Prisma.TransactionClient) {
  await transaction.$queryRaw(
    Prisma.sql`SELECT "id" FROM "Role" WHERE "key" = 'super_admin' FOR UPDATE`
  );
  await transaction.$queryRaw(
    Prisma.sql`SELECT staff."id" FROM "StaffUser" staff INNER JOIN "Role" role ON role."id" = staff."roleId" WHERE role."key" = 'super_admin' AND staff."status" = 'ACTIVE' FOR UPDATE OF staff`
  );
}

export async function assertAnotherActiveSuperAdmin(transaction: Prisma.TransactionClient) {
  const count = await transaction.staffUser.count({
    where: { status: "ACTIVE", role: { key: "super_admin" } }
  });
  if (count > 1) return;
  throw new ConflictException({
    code: "LAST_ACTIVE_SUPER_ADMIN",
    message: "At least one active Super Admin must remain."
  });
}

export function staffNotFound() {
  return new NotFoundException({ code: "STAFF_NOT_FOUND", message: "Staff account not found." });
}

export function roleNotFound() {
  return new BadRequestException({ code: "ROLE_NOT_FOUND", message: "Selected role not found." });
}

export function staffVersionConflict(id: string, expectedVersion: number) {
  return new ConflictException({
    code: "STAFF_VERSION_CONFLICT",
    message: "This staff account changed after it was opened. Refresh and try again.",
    entityId: id,
    expectedVersion
  });
}

export async function withStaffEmailConflict<Result>(operation: () => Promise<Result>) {
  try {
    return await operation();
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw new ConflictException({
        code: "STAFF_EMAIL_CONFLICT",
        message: "A staff account already uses this email address."
      });
    }
    throw error;
  }
}
