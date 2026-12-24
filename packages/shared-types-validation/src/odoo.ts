import { z } from "zod";

export const odooErrorCodes = [
  "ODOO_INVALID_PAYLOAD",
  "ODOO_UNSUPPORTED_TARGET",
  "ODOO_AUTH_FAILED",
  "ODOO_REFRESH_FAILED",
  "ODOO_FORBIDDEN",
  "ODOO_REJECTED",
  "ODOO_RATE_LIMITED",
  "ODOO_CONFLICT",
  "ODOO_VERIFICATION_FAILED",
  "ODOO_RECORD_MISMATCH",
  "ODOO_RECORD_NOT_FOUND",
  "ODOO_OUTCOME_UNKNOWN"
] as const;

export type OdooErrorCode = (typeof odooErrorCodes)[number];
export function isOdooErrorCode(value: unknown): value is OdooErrorCode {
  return odooErrorCodes.some((code) => code === value);
}

export const odooRouteSchema = z.enum([
  "sales_inquiry",
  "demo_request",
  "pricing_quote",
  "general_inquiry",
  "popup_lead"
]);
export type OdooRoute = z.infer<typeof odooRouteSchema>;
export const odooRoutesSchema = z
  .array(odooRouteSchema)
  .max(odooRouteSchema.options.length)
  .refine((routes) => new Set(routes).size === routes.length);

export const odooMappingSchema = z.strictObject({
  phoneField: z.enum(["phone", "mobile"]),
  includeCity: z.boolean(),
  includeCompany: z.boolean(),
  includeCountry: z.boolean()
});
export type OdooMapping = z.infer<typeof odooMappingSchema>;

export const odooSettingsInputSchema = z
  .strictObject({
    version: z.number().int().min(1).max(2_147_483_646),
    enabled: z.boolean(),
    routes: odooRoutesSchema,
    mapping: odooMappingSchema,
    dedupeMinutes: z.number().int().min(0).max(60).optional(),
    repeatHours: z.number().int().min(0).max(168).optional(),
    popupCampaignIds: z
      .array(z.uuid())
      .max(100)
      .refine((ids) => new Set(ids).size === ids.length)
      .optional(),
    maxAttempts: z.number().int().min(1).max(10).nullable().optional(),
    backoffMs: z.number().int().min(1).max(300000).nullable().optional()
  })
  .refine((value) => !value.enabled || value.routes.length > 0);
export type OdooSettingsInput = z.infer<typeof odooSettingsInputSchema>;
export type OdooSettingsView = OdooSettingsInput & {
  mode: "DISABLED" | "SIMULATION" | "LIVE";
  liveActive?: boolean;
};

export const odooLogStatusSchema = z.enum(["PENDING", "SUCCESS", "FAILED", "RETRYING"]);
export interface OdooLogView {
  id: string;
  version: number;
  formSubmissionId: string | null;
  popupLeadSubmissionId?: string | null;
  verifiedAt?: string | null;
  repeatCount?: number;
  lastRepeatAt?: string | null;
  canVerify?: boolean;
  test?: boolean;
  targetObject: "CRM_LEAD" | "HELPDESK_TICKET";
  status: z.infer<typeof odooLogStatusSchema>;
  attemptCount: number;
  lastError: string | null;
  externalRecordId: string | null;
  retryAt: string | null;
  updatedAt: string;
  simulation: boolean;
  live?: boolean;
  canRetry: boolean;
  needsReview: boolean;
}

export interface OdooLogPage {
  items: OdooLogView[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  counts: Record<OdooLogView["status"], number>;
}

type Environment = Readonly<Record<string, string | undefined>>;
export function odooSimulationEnabled(env: Environment) {
  return (
    env.ODOO_SIMULATION_ENABLED === "true" &&
    ["local", "development", "test"].includes(env.APP_ENV ?? "") &&
    ["development", "test", undefined].includes(env.NODE_ENV) &&
    env.ODOO_SYNC_ENABLED !== "true"
  );
}

export function odooLiveEnabled(env: Environment) {
  return (
    env.ODOO_SYNC_ENABLED === "true" &&
    env.ODOO_SIMULATION_ENABLED !== "true" &&
    (env.ODOO_ADMIN_HOSTS_ENABLED === "true" || Boolean(env.ODOO_ALLOWED_ORIGINS?.trim())) &&
    /^[0-9a-f]{64}$/i.test(env.INTEGRATION_ENCRYPTION_KEY ?? "")
  );
}
export const odooSimulationQueue = "odoo-sync-simulation";
export function odooQueueName(env: Environment) {
  return odooLiveEnabled(env) ? "odoo-sync-live" : odooSimulationQueue;
}
export function odooQueuePrefix(env: Environment) {
  return env.QUEUE_PREFIX?.trim() || "taskedin-odoo-simulation";
}

export function odooJobId(id: string, version: number) {
  return `${id}-v${version}`;
}
