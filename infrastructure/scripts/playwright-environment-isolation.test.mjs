import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import test from "node:test";

const repository = fileURLToPath(new URL("../../", import.meta.url));
const scripts = JSON.parse(readFileSync(join(repository, "package.json"), "utf8")).scripts;
const backendRequire = createRequire(
  new URL("../../apps/backend-api/package.json", import.meta.url)
);
const typescriptLoader = pathToFileURL(backendRequire.resolve("tsx")).href;
const scratch = join(repository, "tmp/playwright-environment-isolation");
mkdirSync(scratch, { recursive: true });

function fixture(context, { local = true } = {}) {
  const main = mkdtempSync(join(scratch, "case-"));
  context.after(() => {
    assert.ok(resolve(main).startsWith(`${resolve(scratch)}${sep}`));
    rmSync(main, { recursive: true, force: true });
  });
  const worktree = join(main, ".worktrees", "isolated");
  const gitDirectory = join(main, ".git", "worktrees", "isolated");
  mkdirSync(worktree, { recursive: true });
  mkdirSync(gitDirectory, { recursive: true });
  writeFileSync(join(worktree, ".git"), `gitdir: ${gitDirectory}\n`);
  writeFileSync(
    join(main, ".env"),
    "DATABASE_URL=synthetic-parent-database\nJWT_SECRET=synthetic-parent-jwt\n" +
      "SYNTHETIC_ENV_IDENTITY=parent\nSYNTHETIC_PARENT_ONLY=must-not-load\n" +
      "NODE_ENV=development\nAPP_ENV=development\nREDIS_URL=synthetic-parent-redis\n"
  );
  if (local) {
    writeFileSync(
      join(worktree, ".env"),
      "DATABASE_URL=synthetic-worktree-database\nJWT_SECRET=synthetic-worktree-jwt\n" +
        "SYNTHETIC_ENV_IDENTITY=worktree\n" +
        "NODE_ENV=development\nAPP_ENV=development\nREDIS_URL=synthetic-worktree-redis\n"
    );
  }
  const probe = join(main, "config-probe.mjs");
  writeFileSync(
    probe,
    `const loaded = await import(process.env.SYNTHETIC_CONFIG_URL);
console.log(JSON.stringify({
  configLoaded: Boolean(loaded.default.webServer),
  database: process.env.DATABASE_URL,
  identity: process.env.SYNTHETIC_ENV_IDENTITY,
  parentOnly: process.env.SYNTHETIC_PARENT_ONLY ?? null,
  nodeEnv: process.env.NODE_ENV,
  appEnv: process.env.APP_ENV,
  redis: process.env.REDIS_URL,
  workers: loaded.default.workers,
  fullyParallel: loaded.default.fullyParallel,
  retries: loaded.default.retries,
  timeout: loaded.default.timeout,
  expectTimeout: loaded.default.expect?.timeout,
  grep: loaded.default.grep?.source ?? null,
  grepInvert: loaded.default.grepInvert?.source ?? null,
  testMatch: loaded.default.testMatch ?? null,
  webServer: loaded.default.webServer
}));\n`
  );
  return { worktree, probe };
}

function probeAliasInvocation(invocation, paths, environment = {}) {
  const tokens = invocation.trim().split(/\s+/u);
  let startupFlags;
  if (tokens[0] === "node") {
    const cli = tokens.indexOf("node_modules/@playwright/test/cli.js");
    assert.ok(cli > 0, "Node browser aliases must invoke the Playwright CLI");
    startupFlags = tokens.slice(1, cli);
  } else {
    assert.equal(tokens[0], "playwright");
    startupFlags = [];
  }
  const configuration =
    tokens.find((token) => token.startsWith("--config="))?.slice("--config=".length) ??
    "playwright.config.ts";
  // Preserve actual alias startup flags, but replace test discovery with config import only.
  // The child can read only the synthetic local/fallback environment selected by its CWD.
  const result = spawnSync(
    process.execPath,
    [...startupFlags, "--import", typescriptLoader, paths.probe],
    {
      cwd: paths.worktree,
      encoding: "utf8",
      env: {
        ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}),
        PATH: process.env.PATH,
        SYNTHETIC_CONFIG_URL: pathToFileURL(join(repository, configuration)).href,
        TEMP: scratch,
        TMP: scratch,
        ...environment
      },
      timeout: 30_000
    }
  );
  assert.equal(result.status, 0, result.stderr);
  const observed = JSON.parse(result.stdout.trim());
  assert.equal(observed.configLoaded, true);
  return observed;
}

const browserScripts = Object.entries(scripts).filter(([name]) =>
  /^test:(?:e2e|a11y):/u.test(name)
);

for (const [name, script] of browserScripts) {
  test(`${name} starts with only its nearest synthetic worktree environment`, (context) => {
    const paths = fixture(context);
    for (const invocation of script.split("&&")) {
      const observed = probeAliasInvocation(invocation, paths);
      assert.equal(observed.identity, "worktree");
      assert.equal(observed.database, "synthetic-worktree-database");
      assert.equal(observed.parentOnly, null, "the parent environment must never be loaded");
    }
  });
}

test("browser aliases leave environment selection to Playwright instead of preloading paths", () => {
  for (const [name, script] of browserScripts) {
    assert.doesNotMatch(script, /--env-file(?:-if-exists)?(?:=|\s)/u, name);
  }
});

test("browser configs retain the linked-worktree fallback when local env is absent", (context) => {
  const paths = fixture(context, { local: false });
  for (const configuration of [
    "playwright.config.ts",
    "playwright.popup.config.ts",
    "playwright.custom-code.config.ts",
    "playwright.motion.config.ts"
  ]) {
    const observed = probeAliasInvocation(`playwright test --config=${configuration}`, paths);
    assert.equal(observed.identity, "parent");
    assert.equal(observed.database, "synthetic-parent-database");
    assert.equal(observed.parentOnly, "must-not-load");
    if (configuration !== "playwright.config.ts") assert.equal(observed.workers, 1);
  }
});

const motionTitle = "Store Download Falling Rays stable canvas @production-motion";
const functionalTitle = "Store Download Falling Rays reduced motion static frame";

function selects(configuration, title) {
  return (
    (!configuration.grep || new RegExp(configuration.grep).test(title)) &&
    (!configuration.grepInvert || !new RegExp(configuration.grepInvert).test(title))
  );
}

test("CI separates the production motion case without changing local functional coverage", (context) => {
  const paths = fixture(context);
  const local = probeAliasInvocation("playwright test", paths);
  const ci = probeAliasInvocation("playwright test", paths, { CI: "true" });
  assert.equal(selects(local, motionTitle), true);
  assert.equal(selects(local, functionalTitle), true);
  assert.equal(selects(ci, motionTitle), false);
  assert.equal(selects(ci, functionalTitle), true);
  assert.equal(ci.workers, 2);
  assert.equal(ci.retries, 2);
  assert.equal(ci.timeout, 45_000);
  assert.equal(ci.expectTimeout, 7_500);
  for (const configured of [local, ci]) {
    assert.match(configured.webServer[1].command, /next dev -p 3100$/u);
    assert.match(configured.webServer[2].command, /next dev -p 3101$/u);
    assert.equal(configured.webServer[0].env.PUBLIC_REVALIDATION_ENABLED, "true");
    assert.equal(configured.webServer[1].env.PUBLIC_REVALIDATION_ENABLED, "true");
    assert.equal(
      configured.webServer[0].env.PUBLIC_REVALIDATION_INTERNAL_URL,
      "http://localhost:3100/api/internal/public-revalidate"
    );
    assert.equal(
      configured.webServer[0].env.PUBLIC_REVALIDATION_HMAC_SECRET,
      configured.webServer[1].env.PUBLIC_REVALIDATION_HMAC_SECRET
    );
  }
});

test("production motion uses only fresh production public assets and the unchanged isolated API", (context) => {
  const paths = fixture(context);
  const base = probeAliasInvocation("playwright test", paths, { CI: "true" });
  const motion = probeAliasInvocation(
    "playwright test --config=playwright.motion.config.ts",
    paths,
    { CI: "true", PLAYWRIGHT_REUSE_EXISTING_SERVER: "true" }
  );
  assert.equal(selects(motion, motionTitle), true);
  assert.equal(selects(motion, functionalTitle), false);
  assert.equal(motion.testMatch, "**/public-home.spec.ts");
  assert.equal(motion.workers, 1);
  assert.equal(motion.fullyParallel, false);
  assert.equal(motion.retries, base.retries);
  assert.equal(motion.timeout, base.timeout);
  assert.equal(motion.expectTimeout, base.expectTimeout);
  assert.equal(motion.webServer.length, 2);
  assert.deepEqual(motion.webServer[0], { ...base.webServer[0], reuseExistingServer: false });
  assert.equal(motion.webServer[0].env.NODE_ENV, undefined);
  const publicServer = motion.webServer[1];
  assert.match(publicServer.command, /@taskedin\/public-website exec next start -p 3100$/u);
  assert.deepEqual(publicServer.env, { ...base.webServer[1].env, NODE_ENV: "production" });
  assert.equal(publicServer.reuseExistingServer, false);
  assert.equal(publicServer.env.API_INTERNAL_BASE_URL, "http://localhost:4100/api/v1");
  assert.equal(publicServer.env.API_PROXY_TARGET, "http://localhost:4100");
  assert.equal(publicServer.env.MEDIA_PROXY_TARGET, "http://localhost:4100/uploads");
  assert.equal(publicServer.env.NEXT_PUBLIC_API_BASE_URL, "/api/v1");
  assert.equal(motion.database, "synthetic-worktree-database");
  assert.equal(motion.redis, "synthetic-worktree-redis");
  assert.equal(motion.nodeEnv, "development");
  assert.equal(motion.appEnv, "development");
  assert.equal(motion.parentOnly, null);
});

test("popup and Custom Code configs preserve their server modes when CI filters motion", (context) => {
  const paths = fixture(context);
  const base = probeAliasInvocation("playwright test", paths, { CI: "true" });
  const popup = probeAliasInvocation("playwright test --config=playwright.popup.config.ts", paths, {
    CI: "true"
  });
  const custom = probeAliasInvocation(
    "playwright test --config=playwright.custom-code.config.ts",
    paths,
    { CI: "true" }
  );
  assert.deepEqual(popup.webServer, base.webServer);
  assert.deepEqual(custom.webServer[0], base.webServer[0]);
  assert.deepEqual(custom.webServer[2], base.webServer[2]);
  assert.match(custom.webServer[1].command, /build && .*next start/u);
  assert.equal(custom.webServer[1].env.NODE_ENV, "production");
  assert.equal(popup.workers, 1);
  assert.equal(custom.workers, 1);
  assert.equal(popup.grepInvert, base.grepInvert);
  assert.equal(custom.grepInvert, base.grepInvert);
});
