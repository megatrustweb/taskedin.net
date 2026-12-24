import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

// Only the API and worker development commands preload this module.
// Never import general environment overrides or a switch that enables delivery.
export function loadLocalProviderEnvironment(env, read) {
  if (env.APP_ENV !== "local" || (env.NODE_ENV && env.NODE_ENV !== "development") || env.CI) return;
  let values;
  try {
    values = parseEnv(read());
  } catch (error) {
    if (error?.code === "ENOENT") return;
    throw new Error("Private provider configuration could not be read.");
  }
  for (const key of [
    "INTEGRATION_ENCRYPTION_KEY",
    "ODOO_ALLOWED_ORIGINS",
    "ODOO_ADMIN_HOSTS_ENABLED",
    "SMTP_ALLOWED_HOSTS"
  ]) {
    if (!env[key] && values[key]) env[key] = values[key];
  }
}
loadLocalProviderEnvironment(process.env, () =>
  readFileSync(new URL("../../.local-storage/provider-dev/.env", import.meta.url), "utf8")
);
