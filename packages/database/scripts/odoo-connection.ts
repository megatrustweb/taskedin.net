import type { IntegrationProfile, PrismaClient } from "../generated/prisma-client/index.js";
import {
  allowedOdooOrigins,
  odooCredentials,
  odooLiveEnabled,
  type OdooCredentials
} from "@taskedin/shared-types-validation";
import { openProfile, sealProfile } from "./profile-encryption.ts";

export { odooTransport } from "./odoo-transport.ts";
export function readConnection(row: IntegrationProfile) {
  if (!row.sealed || row.id !== "odoo") throw new Error("ODOO_CONNECTION_REQUIRED");
  const result = odooCredentials.safeParse(openProfile("odoo", row.version, row.sealed));
  if (!result.success) throw new Error("ODOO_CONNECTION_UNAVAILABLE");
  return result.data;
}

export function approvedTarget(config: OdooCredentials, env: NodeJS.ProcessEnv) {
  return (
    env.NODE_TLS_REJECT_UNAUTHORIZED !== "0" &&
    (allowedOdooOrigins(env).includes(config.origin) ||
      (config.adminOrigin === true &&
        env.ODOO_ADMIN_HOSTS_ENABLED === "true" &&
        allowedOdooOrigins({ ODOO_ALLOWED_ORIGINS: config.origin }).includes(config.origin)))
  );
}

type Tokens = { accessToken: string; refreshToken: string };
export function connectionStore(
  db: PrismaClient,
  binding: string,
  env: NodeJS.ProcessEnv,
  active = true
) {
  const where = { id: "odoo", active, binding, rotating: false };
  async function load(signal: AbortSignal) {
    signal.throwIfAborted();
    if (!odooLiveEnabled(env)) throw new Error("ODOO_INACTIVE");
    const row = await db.integrationProfile.findFirstOrThrow({ where });
    const config = readConnection(row);
    if (!approvedTarget(config, env) || !config.accessToken || !config.refreshToken)
      throw new Error("ODOO_INACTIVE");
    signal.throwIfAborted();
    return { version: row.version, config };
  }
  return {
    load,
    async read(signal: AbortSignal) {
      const { version, config } = await load(signal);
      return { version: String(version), accessToken: config.accessToken! };
    },
    async rotateIfCurrent(
      expected: string,
      renew: (token: string) => Promise<Tokens>,
      signal: AbortSignal
    ) {
      const { version, config } = await load(signal);
      if (String(version) !== expected) return;
      // Claim before sending a single-use token. A crash leaves the pair quarantined.
      const claimed = await db.integrationProfile.updateMany({
        where: { ...where, version },
        data: { rotating: true }
      });
      if (claimed.count !== 1) throw new Error("ODOO_RENEWAL_BUSY");
      const fence = { id: "odoo", binding, version, rotating: true };
      try {
        signal.throwIfAborted();
        const pair = await renew(config.refreshToken!);
        signal.throwIfAborted();
        const sealed = sealProfile(
          "odoo",
          version + 1,
          odooCredentials.parse({ ...config, ...pair })
        );
        await db.$transaction(async (tx) => {
          const saved = await tx.integrationProfile.updateMany({
            where: fence,
            data: { sealed, version: { increment: 1 }, rotating: false }
          });
          if (saved.count !== 1) throw new Error("ODOO_RENEWAL_STALE");
          await tx.auditLog.create({
            data: {
              action: "odoo.credentials_rotated",
              entityType: "IntegrationProfile",
              entityId: "odoo",
              metadata: { finalVersion: version + 1 }
            }
          });
        });
      } catch {
        await db.integrationProfile.updateMany({
          where: fence,
          data: { active: false, checkCode: "RENEW" }
        });
        throw new Error("ODOO_RENEWAL_REQUIRED");
      }
    }
  };
}
