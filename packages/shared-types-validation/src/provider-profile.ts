import { z } from "zod";
export const odooToken = z
  .string()
  .max(8192)
  .regex(/^[a-zA-Z0-9_.~+/-]+=*$/);
export const integrationProof = z.strictObject({
  password: z.string().min(1).max(256),
  code: z
    .string()
    .regex(/^(?:\d{6}|[a-f\d]{20})$/i)
    .optional()
});
export const providerVersion = z.number().int().positive().max(2147483646);
export const odooConnectionFields = z.strictObject({
  origin: z.string().max(265).url(),
  database: z.string().regex(/^[\w.-]{1,128}$/),
  login: z.string().trim().min(1).max(254).optional(),
  accountPassword: z.string().min(1).max(1024).optional(),
  appKey: z.string().trim().min(1).max(8192).optional(),
  accessToken: odooToken.optional(),
  refreshToken: odooToken.optional()
});
export const odooCredentials = odooConnectionFields
  .extend({ adminOrigin: z.literal(true).optional() })
  .refine(
    (v) =>
      Boolean(v.accessToken) === Boolean(v.refreshToken) &&
      Boolean(v.login) === Boolean(v.accountPassword) &&
      Boolean(v.login) === Boolean(v.appKey) &&
      Boolean(v.accessToken || v.login)
  );
export type OdooCredentials = z.infer<typeof odooCredentials>;
export const knownLeadFields = [
  "name",
  "type",
  "contact_name",
  "email_from",
  "phone",
  "mobile",
  "city",
  "partner_name",
  "description"
] as const;
export type ConnectionCheck =
  | "READY"
  | "AUTH"
  | "DENIED"
  | "RESPONSE"
  | "UNAVAILABLE"
  | "FIELDS"
  | "RENEW";
export interface ConnectionView {
  version: number;
  keyReady: boolean;
  liveAllowed: boolean;
  active: boolean;
  configured: boolean;
  locked: boolean;
  hasTokens: boolean;
  hasLogin: boolean;
  customOriginAllowed?: boolean;
  origins: string[];
  origin?: string;
  database?: string;
  login?: string;
  checkedAt: string | null;
  checkCode: ConnectionCheck | null;
  fields: string[];
  rotating: boolean;
}
export function allowedOdooOrigins(env: Readonly<Record<string, string | undefined>>) {
  const configured = env.ODOO_ALLOWED_ORIGINS?.split(",").map((s) => s.trim()) ?? [];
  return [
    ...new Set(
      configured.filter((origin) => {
        try {
          const u = new URL(origin);
          return (
            origin === u.origin &&
            u.protocol === "https:" &&
            !u.port &&
            u.hostname.length <= 253 &&
            /^(?:[a-z0-9][a-z0-9-]{0,62}\.)+[a-z]{2,63}$/.test(u.hostname) &&
            !/\.(localhost|local|internal)$/.test(u.hostname)
          );
        } catch {
          return false;
        }
      })
    )
  ];
}
