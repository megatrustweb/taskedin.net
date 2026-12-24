import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException
} from "@nestjs/common";
import type { IntegrationProfile } from "@taskedin/database/client";
import { readConnection, approvedTarget } from "@taskedin/database/odoo-connection";
import {
  integrationProof,
  allowedOdooOrigins,
  odooCredentials,
  odooConnectionFields,
  providerVersion
} from "@taskedin/shared-types-validation";
import { z } from "zod";

export const common = { version: providerVersion, proof: integrationProof };
export const edit = z.strictObject({
  ...common,
  connection: odooConnectionFields.nullable(),
  removeLogin: z.boolean().optional(),
  removeTokens: z.boolean().optional()
});
export const check = z.strictObject({ ...common, login: z.boolean().optional() });
export const activation = z.strictObject({ ...common, active: z.boolean() });
export const stale = () =>
  new ConflictException({ code: "ODOO_VERSION_CONFLICT", message: "Reload provider settings." });
export const invalid = () => new BadRequestException("Invalid connection settings.");
export const where = { id: "odoo" };
export function decode(row: IntegrationProfile) {
  try {
    return row.sealed ? readConnection(row) : undefined;
  } catch {
    throw new ServiceUnavailableException("Connection key unavailable.");
  }
}
export function merge(row: IntegrationProfile, input: z.infer<typeof edit>, canActivate = false) {
  if (!input.connection) return null;
  const current = decode(row);
  const c = input.connection;
  const same =
    current &&
    current.origin === c.origin &&
    current.database === c.database &&
    (!c.login || c.login === current.login);
  const prior = same ? current : undefined;
  const custom = !allowedOdooOrigins(process.env).includes(c.origin);
  if (custom && !canActivate && !(current?.adminOrigin && c.origin === current.origin))
    throw invalid();
  if (
    Boolean(c.accessToken) !== Boolean(c.refreshToken) ||
    (row.rotating && !c.accessToken && !input.removeTokens)
  )
    throw invalid();
  const result = odooCredentials.safeParse({
    ...prior,
    ...c,
    adminOrigin: custom ? true : undefined,
    ...(input.removeTokens ? { accessToken: undefined, refreshToken: undefined } : {}),
    ...(input.removeLogin
      ? { login: undefined, accountPassword: undefined, appKey: undefined }
      : {})
  });
  if (!result.success || !approvedTarget(result.data, process.env)) throw invalid();
  return result.data;
}
