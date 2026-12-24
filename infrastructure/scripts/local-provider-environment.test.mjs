import assert from "node:assert/strict";
import test from "node:test";
import { loadLocalProviderEnvironment } from "./local-provider-environment.mjs";

test("local providers never override server settings or enable external delivery", () => {
  const env = { APP_ENV: "local", SMTP_ALLOWED_HOSTS: "localhost" };
  loadLocalProviderEnvironment(env, () =>
    [
      "ODOO_ALLOWED_ORIGINS=https://crm.example.invalid",
      "ODOO_ADMIN_HOSTS_ENABLED=true",
      "SMTP_ALLOWED_HOSTS=other.invalid",
      "ODOO_SYNC_ENABLED=true",
      "MAIL_TRANSPORT=smtp",
      "NODE_OPTIONS=ignored"
    ].join("\n")
  );
  assert.deepEqual(env, {
    APP_ENV: "local",
    SMTP_ALLOWED_HOSTS: "localhost",
    ODOO_ADMIN_HOSTS_ENABLED: "true",
    ODOO_ALLOWED_ORIGINS: "https://crm.example.invalid"
  });
});
test("provider overrides are optional and only available to local dev sessions", () => {
  for (const env of [
    {},
    { APP_ENV: "production" },
    { APP_ENV: "test" },
    { APP_ENV: "staging" },
    { APP_ENV: "local", CI: "true" },
    { APP_ENV: "local", NODE_ENV: "test" }
  ]) {
    loadLocalProviderEnvironment(env, () => assert.fail("no local provider reads"));
  }
  const local = { APP_ENV: "local" };
  loadLocalProviderEnvironment(local, () => {
    throw Object.assign(new Error("missing"), { code: "ENOENT" });
  });
  assert.throws(
    () =>
      loadLocalProviderEnvironment(local, () => {
        throw new Error("private");
      }),
    /^Error: Private provider configuration could not be read\.$/
  );
});
