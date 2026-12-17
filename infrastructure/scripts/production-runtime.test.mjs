import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parse } from "yaml";

const compose = parse(readFileSync(new URL("../production/compose.yml", import.meta.url), "utf8"), {
  merge: true
});
const { services } = compose;

test("production references immutable applications and private external state", () => {
  assert.equal(compose.name, "taskedin-production");
  assert.deepEqual(Object.keys(services).sort(), ["admin", "api", "migrate", "public", "worker"]);
  for (const [name, service] of Object.entries(services)) {
    assert.match(service.image, /@sha256:\$\{[A-Z_]+_DIGEST:\?required\}$/);
    assert.equal(service.build, undefined);
    assert.equal(service.user, "1000:1000");
    assert.equal(service.read_only, true);
    assert.deepEqual(service.cap_drop, ["ALL"]);
    assert.equal(service.environment.APP_ENV, "production");
    assert.equal(service.environment.NODE_ENV, "production");
    assert.equal(service.environment.ODOO_SIMULATION_ENABLED, "false");
    assert.equal(service.environment.ODOO_SYNC_ENABLED, "false");
    for (const port of service.ports ?? []) assert.match(port, /^127\.0\.0\.1:/);
    if (name !== "migrate") assert.ok(service.healthcheck.test);
  }
  assert.deepEqual(services.migrate.profiles, ["tools"]);
  assert.deepEqual(services.migrate.command, ["corepack", "pnpm", "prisma:migrate:deploy"]);
  assert.equal(services.migrate.restart, "no");
  assert.equal(services.api.environment.STORAGE_PROVIDER, "s3");
  assert.equal(services.api.environment.S3_PUBLIC_BASE_URL, "/uploads");
  assert.equal(services.api.environment.SWAGGER_ENABLED, "false");
  assert.equal(
    new Set(["api", "worker", "migrate"].map((key) => services[key].env_file[0])).size,
    3
  );
  for (const app of [services.admin, services.public]) {
    assert.equal(app.env_file, undefined);
    assert.equal(app.environment.NEXT_PUBLIC_API_BASE_URL, "/api/v1");
    assert.equal(app.depends_on.api.condition, "service_healthy");
  }
});
