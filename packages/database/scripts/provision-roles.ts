import { PrismaClient } from "@taskedin/database/client";
import { staffRolePresets } from "./editorial-roles.ts";

const connection = process.env.DATABASE_URL;
if (!connection || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(connection).hostname)) {
  throw new Error("Role provisioning requires a local PostgreSQL connection.");
}
const prisma = new PrismaClient();
try {
  const result = await prisma.$transaction(
    async (tx) => {
      const permissions = new Map(
        (await tx.permission.findMany({ select: { key: true, id: true } })).map((row) => [
          row.key,
          row.id
        ])
      );
      const created: string[] = [];
      const preserved: string[] = [];
      for (const { grants, ...preset } of staffRolePresets) {
        const existing = await tx.role.findUnique({
          where: { key: preset.key },
          select: { id: true }
        });
        if (existing) {
          preserved.push(preset.key);
          continue;
        }
        const data = grants.map((key) => {
          const permissionId = permissions.get(key);
          if (!permissionId) throw new Error("Missing permission. Apply migrations first: " + key);
          return { permissionId };
        });
        const role = await tx.role.create({
          data: { ...preset, permissions: { createMany: { data } } },
          select: { id: true }
        });
        await tx.auditLog.create({
          data: {
            action: "role.create",
            entityType: "Role",
            entityId: role.id,
            metadata: { permissionCount: data.length }
          }
        });
        created.push(preset.key);
      }
      return { created, preserved };
    },
    { isolationLevel: "Serializable" }
  );
  console.log(JSON.stringify(result));
} finally {
  await prisma.$disconnect();
}
