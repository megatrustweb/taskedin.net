import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { matchesGlob } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { runCaptureCheck } from "./mail-capture-check.mjs";

const here = new URL("./", import.meta.url);
const composeText = readFileSync(new URL("compose.yml", here), "utf8");
const compose = parse(composeText);
const dockerfile = readFileSync(new URL("Dockerfile", here), "utf8");
const nativeBuild = readFileSync(new URL("build-native.sh", here), "utf8");
const nativeToolCheck = readFileSync(new URL("verify-native-build-tools.mjs", here), "utf8");
const runtimeProbe = readFileSync(new URL("runtime-probe.mjs", here), "utf8");
const healthcheck = readFileSync(new URL("healthcheck.mjs", here), "utf8");
const dockerignore = readFileSync(new URL("../../.dockerignore", here), "utf8");
const initSql = readFileSync(new URL("postgres-init.sql", here), "utf8");
const mailCaptureCheck = readFileSync(new URL("mail-capture-check.mjs", here), "utf8");
const redisEntrypoint = readFileSync(new URL("redis-entrypoint.sh", here), "utf8");

const appServices = ["public", "admin", "api", "worker"];
const allRuntimeServices = [...appServices, "postgres", "redis"];
const captureEnv = {
  CAPTURE_API_URL: "http://api:4000/api/v1",
  CAPTURE_MAILPIT_URL: "http://mailpit:8025",
  ADMIN_SITE_URL: "https://admin.example.invalid",
  CAPTURE_TEST_EMAIL: "staff@example.invalid",
  CAPTURE_OLD_PASSWORD: "old-private-password",
  CAPTURE_NEW_PASSWORD: "new-private-password"
};

test("capture CLI executes directly and fails closed without required inputs", () => {
  const result = spawnSync(
    process.execPath,
    [fileURLToPath(new URL("mail-capture-check.mjs", here))],
    {
      encoding: "utf8",
      env: {}
    }
  );
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.equal(result.stderr, "mail capture check: FAILED\n");
  assert.match(mailCaptureCheck, /pathToFileURL\(resolve\(process\.argv\[1\]\)\)/);
});

test("capture smoke rejects unsafe configuration before making requests", async () => {
  const invalidEnvironments = [
    { CAPTURE_API_URL: "http://attacker.invalid/api/v1" },
    { CAPTURE_API_URL: "http://user:secret@api:4000/api/v1" },
    { CAPTURE_MAILPIT_URL: "http://attacker.invalid" },
    { ADMIN_SITE_URL: "http://admin.example.invalid" },
    { CAPTURE_TEST_EMAIL: "real@example.com" },
    { CAPTURE_NEW_PASSWORD: captureEnv.CAPTURE_OLD_PASSWORD }
  ];
  for (const override of invalidEnvironments) {
    let calls = 0;
    await assert.rejects(
      runCaptureCheck({
        env: { ...captureEnv, ...override },
        fetchImpl: async () => {
          calls += 1;
          throw new Error("unexpected request");
        }
      })
    );
    assert.equal(calls, 0);
  }
});

test("capture smoke verifies API and inbox boundaries without exposing secrets", async () => {
  const calls = [];
  const statuses = [];
  const timeouts = [];
  const clock = [0, 100, 200, 500];
  const resetUrl = "https://admin.example.invalid/reset-password?token=private-reset-token";
  const responses = [
    [201, { message: "If the email exists, password reset instructions will be prepared." }],
    [
      200,
      {
        messages: [
          {
            ID: "message-1",
            To: [{ Address: "staff@example.invalid" }],
            Created: "2099-01-01T00:00:00.000Z"
          }
        ]
      }
    ],
    [200, { To: [{ Address: "staff@example.invalid" }], Text: resetUrl }],
    [201, { message: "Password updated." }],
    [401, { message: "Unauthorized" }],
    [201, { staff: { id: "synthetic" } }],
    [401, { message: "Invalid reset token." }]
  ];
  const fakeFetch = async (url, options) => {
    calls.push({ url: String(url), body: options?.body });
    const [status, body] = responses.shift();
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" }
    });
  };
  await runCaptureCheck({
    env: captureEnv,
    fetchImpl: fakeFetch,
    writeStatus: (label) => statuses.push(label),
    now: () => clock.shift() ?? 500,
    timeoutSignal: (milliseconds) => {
      timeouts.push(milliseconds);
      return new AbortController().signal;
    }
  });
  assert.equal(responses.length, 0);
  assert.deepEqual(statuses, [
    "forgot-password accepted",
    "capture accepted",
    "reset accepted",
    "old password rejected",
    "new password accepted",
    "token reuse rejected"
  ]);
  assert.ok(calls.some(({ url }) => url.endsWith("/api/v1/messages?limit=50")));
  assert.ok(calls.some(({ url }) => url.endsWith("/auth/reset-password")));
  assert.doesNotMatch(statuses.join(" "), /private|token=/);
  assert.ok(timeouts[1] < timeouts[0], "message detail must receive only remaining poll time");
});

test("capture smoke enforces exact API response contracts", async () => {
  const invalidResponses = [
    [200, { message: "Different generic response." }],
    [500, { message: "Failure" }]
  ];
  for (const [status, body] of invalidResponses) {
    await assert.rejects(
      runCaptureCheck({
        env: captureEnv,
        fetchImpl: async () =>
          new Response(JSON.stringify(body), {
            status,
            headers: { "content-type": "application/json" }
          })
      }),
      /generic and token-free/
    );
  }
});

test("capture smoke does not treat server errors as credential or token rejection", async () => {
  const resetUrl = "https://admin.example.invalid/reset-password?token=private-reset-token";
  const validPrefix = [
    [201, { message: "If the email exists, password reset instructions will be prepared." }],
    [
      200,
      {
        messages: [
          {
            ID: "message-1",
            To: [{ Address: "staff@example.invalid" }],
            Created: "2099-01-01T00:00:00.000Z"
          }
        ]
      }
    ],
    [200, { To: [{ Address: "staff@example.invalid" }], Text: resetUrl }],
    [201, { message: "Password updated." }]
  ];
  const cases = [
    [[...validPrefix, [500, { message: "Failure" }]], /old password rejection was inconclusive/i],
    [
      [
        ...validPrefix,
        [401, { message: "Invalid credentials." }],
        [201, { staff: { id: "synthetic" } }],
        [500, { message: "Failure" }]
      ],
      /token reuse rejection was inconclusive/i
    ]
  ];
  for (const [responses, expected] of cases) {
    await assert.rejects(
      runCaptureCheck({
        env: captureEnv,
        fetchImpl: async () => {
          const [status, body] = responses.shift();
          return new Response(JSON.stringify(body), {
            status,
            headers: { "content-type": "application/json" }
          });
        },
        writeStatus: () => {}
      }),
      expected
    );
  }
});

test("capture polling starts no detail work or sleep after its deadline", async () => {
  const forgot = [
    201,
    { message: "If the email exists, password reset instructions will be prepared." }
  ];
  const listWithMatch = [
    200,
    {
      messages: [
        {
          ID: "message-1",
          To: [{ Address: "staff@example.invalid" }],
          Created: "2099-01-01T00:00:00.000Z"
        }
      ]
    }
  ];
  const listEmpty = [200, { messages: [] }];
  for (const listResponse of [listWithMatch, listEmpty]) {
    const responses = [forgot, listResponse];
    const calls = [];
    const sleeps = [];
    const clock = [0, 1, 10_001];
    await assert.rejects(
      runCaptureCheck({
        env: captureEnv,
        fetchImpl: async (url) => {
          calls.push(String(url));
          const [status, body] = responses.shift();
          return new Response(JSON.stringify(body), {
            status,
            headers: { "content-type": "application/json" }
          });
        },
        now: () => clock.shift() ?? 10_001,
        sleep: async (milliseconds) => sleeps.push(milliseconds),
        writeStatus: () => {}
      }),
      /deadline/
    );
    assert.equal(calls.length, 2, "only forgot-password and one list request are allowed");
    assert.deepEqual(sleeps, []);
  }
});

test("capture polling caps its final sleep to the remaining deadline budget", async () => {
  const responses = [
    [201, { message: "If the email exists, password reset instructions will be prepared." }],
    [200, { messages: [] }]
  ];
  const sleeps = [];
  const clock = [0, 9_751, 9_751, 10_000];
  await assert.rejects(
    runCaptureCheck({
      env: captureEnv,
      fetchImpl: async () => {
        const [status, body] = responses.shift();
        return new Response(JSON.stringify(body), {
          status,
          headers: { "content-type": "application/json" }
        });
      },
      now: () => clock.shift() ?? 10_000,
      sleep: async (milliseconds) => sleeps.push(milliseconds),
      writeStatus: () => {}
    }),
    /deadline/
  );
  assert.deepEqual(sleeps, [249]);
});

test("mail capture is isolated and cannot relay externally", () => {
  const mailpit = compose.services.mailpit;
  assert.equal(mailpit.ports, undefined);
  assert.equal(compose.networks.mail.internal, true);
  assert.deepEqual(mailpit.networks, ["mail"]);
  assert.deepEqual(compose.services.api.networks, ["edge", "app", "mail"]);
  assert.equal(
    mailpit.image,
    "axllent/mailpit:v1.31.1@sha256:98b916bd3c8d61f7633a52d3ea2f58d00620cb01ca57ab59edde68c347a95365"
  );
  assert.equal(mailpit.environment.MP_DATABASE, "/tmp/mailpit.db");
  assert.equal(mailpit.environment.MP_SMTP_AUTH_ACCEPT_ANY, undefined);
  assert.equal(mailpit.environment.MP_SMTP_AUTH_ALLOW_INSECURE, undefined);
  assert.doesNotMatch(JSON.stringify(mailpit.environment), /relay|forward/i);
});

test("capture runtime is least-privileged, bounded, and configured only on API", () => {
  const mailpit = compose.services.mailpit;
  assert.equal(String(mailpit.user), "1000:1000");
  assert.equal(mailpit.read_only, true);
  assert.deepEqual(mailpit.cap_drop, ["ALL"]);
  assert.ok(mailpit.security_opt.includes("no-new-privileges:true"));
  assert.equal(mailpit.privileged, undefined);
  assert.ok(mailpit.tmpfs.some((mount) => String(mount).startsWith("/tmp:")));
  assert.ok(mailpit.mem_limit);
  assert.ok(mailpit.cpus);
  assert.ok(mailpit.healthcheck);
  assert.equal(compose.services.api.environment.MAIL_TRANSPORT, "smtp");
  assert.equal(compose.services.api.environment.SMTP_HOST, "mailpit");
  assert.equal(String(compose.services.api.environment.SMTP_PORT), "1025");
  assert.equal(compose.services.api.environment.SMTP_TLS_MODE, "capture");
  assert.equal(compose.services.api.environment.SMTP_FROM, "no-reply@example.invalid");
  assert.equal(compose.services.api.environment.ADMIN_SITE_URL, "${ADMIN_SITE_URL:?required}");
  for (const name of ["public", "admin", "worker", "bootstrap"])
    assert.equal(compose.services[name].environment.SMTP_HOST, undefined);
});

test("capture smoke check is bounded and rejects unsafe inputs and secret output", () => {
  assert.match(mailCaptureCheck, /10_000/);
  assert.match(mailCaptureCheck, /example\.invalid/);
  assert.match(mailCaptureCheck, /https:/);
  assert.match(mailCaptureCheck, /forgot-password/);
  assert.match(mailCaptureCheck, /reset-password/);
  assert.match(mailCaptureCheck, /old password rejected/i);
  assert.match(mailCaptureCheck, /token reuse rejected/i);
  assert.doesNotMatch(
    mailCaptureCheck,
    /console\.(?:log|error)\([^\n]*(?:token|password|body|url)/i
  );
});

test("runtime defines the isolated six-service topology", () => {
  assert.deepEqual(
    Object.keys(compose.services)
      .filter((name) => allRuntimeServices.includes(name))
      .sort(),
    [...allRuntimeServices].sort()
  );
  for (const name of ["postgres", "redis"]) assert.equal(compose.services[name].ports, undefined);
  for (const name of ["public", "admin", "api"]) {
    assert.ok(compose.services[name].ports.every((port) => String(port).startsWith("127.0.0.1:")));
  }
  assert.deepEqual(compose.services.public.ports, ["127.0.0.1:3100:3000"]);
  assert.deepEqual(compose.services.admin.ports, ["127.0.0.1:3101:3001"]);
  assert.deepEqual(compose.services.api.ports, ["127.0.0.1:4100:4000"]);
});

test("published web/API ports use an edge bridge without exposing data services", () => {
  assert.deepEqual(compose.services.public.networks, ["edge"]);
  assert.deepEqual(compose.services.admin.networks, ["edge"]);
  assert.deepEqual(compose.services.api.networks, ["edge", "app", "mail"]);
  for (const name of ["worker", "postgres", "redis", "bootstrap"]) {
    assert.deepEqual(compose.services[name].networks, ["app"]);
  }
  assert.equal(compose.networks.app.internal, true);
  assert.notEqual(compose.networks.edge.internal, true);
});

test("persistent state has explicit named volumes", () => {
  for (const name of ["postgres-data", "redis-data", "media-data"])
    assert.ok(compose.volumes[name]);
  assert.ok(
    compose.services.postgres.volumes.some((mount) => String(mount).startsWith("postgres-data:"))
  );
  assert.ok(
    compose.services.redis.volumes.some((mount) => String(mount).startsWith("redis-data:"))
  );
  for (const name of ["api", "bootstrap"]) {
    assert.ok(
      compose.services[name].volumes.some((mount) => String(mount).startsWith("media-data:"))
    );
  }
});

test("runtime secrets enter only their intended services", () => {
  assert.deepEqual(compose.services.api.env_file, ["${TASKEDIN_RUNTIME_ENV_FILE:?required}"]);
  assert.deepEqual(compose.services.worker.env_file, ["${TASKEDIN_WORKER_ENV_FILE:?required}"]);
  assert.deepEqual(compose.services.bootstrap.env_file, [
    "${TASKEDIN_BOOTSTRAP_ENV_FILE:?required}"
  ]);
  assert.equal(compose.services.public.env_file, undefined);
  for (const service of ["api", "public"]) {
    assert.equal(
      compose.services[service].environment.PUBLIC_REVALIDATION_ENABLED,
      "${PUBLIC_REVALIDATION_ENABLED:-false}"
    );
    assert.equal(
      compose.services[service].environment.PUBLIC_REVALIDATION_INTERNAL_URL,
      "http://public:3000/api/internal/public-revalidate"
    );
    assert.equal(
      compose.services[service].environment.PUBLIC_REVALIDATION_HMAC_SECRET,
      "${PUBLIC_REVALIDATION_HMAC_SECRET:-}"
    );
  }
  assert.equal(compose.services.admin.environment.PUBLIC_REVALIDATION_HMAC_SECRET, undefined);
  assert.equal(compose.services.worker.environment.PUBLIC_REVALIDATION_HMAC_SECRET, undefined);
  assert.equal(compose.services.admin.env_file, undefined);
  const webEnvironment = JSON.stringify([
    compose.services.public.environment,
    compose.services.admin.environment
  ]);
  for (const secret of ["DATABASE_URL", "REDIS_URL", "JWT_SECRET", "POSTGRES_PASSWORD"])
    assert.doesNotMatch(webEnvironment, new RegExp(secret));
  assert.match(composeText, /POSTGRES_PASSWORD:\s*\$\{POSTGRES_PASSWORD:\?required\}/);
  assert.match(
    composeText,
    /TASKEDIN_DATABASE_PASSWORD:\s*\$\{TASKEDIN_DATABASE_PASSWORD:\?required\}/
  );
  assert.match(composeText, /REDIS_PASSWORD:\s*\$\{REDIS_PASSWORD:\?required\}/);
});

test("applications run production behavior with staging identity and safe integration defaults", () => {
  for (const name of [...appServices, "bootstrap"]) {
    assert.equal(compose.services[name].environment.NODE_ENV, "production");
    assert.equal(compose.services[name].environment.APP_ENV, "staging");
    assert.equal(compose.services[name].environment.ODOO_SYNC_ENABLED, "false");
  }
  assert.equal(compose.services.api.environment.TRUST_PROXY_HOPS, "1");
  assert.equal(compose.services.api.environment.SWAGGER_ENABLED, "false");
  for (const name of ["public", "admin", "worker"]) {
    assert.equal(compose.services[name].environment.SWAGGER_ENABLED, undefined);
  }
  assert.equal(
    compose.services.api.environment.MEDIA_UPLOAD_TEMP_DIR,
    "/var/lib/taskedin/upload-tmp"
  );
  assert.equal(compose.services.api.environment.MEDIA_UPLOAD_TEMP_MAX_AGE_SECONDS, "3600");
  assert.ok(
    compose.services.api.tmpfs.some((mount) =>
      String(mount).startsWith("/var/lib/taskedin/upload-tmp:")
    )
  );
  assert.match(
    compose.services.api.tmpfs.find((mount) =>
      String(mount).startsWith("/var/lib/taskedin/upload-tmp:")
    ),
    /size=256m/
  );
  assert.equal(compose.services.public.environment.API_INTERNAL_BASE_URL, "http://api:4000/api/v1");
  for (const name of ["public", "admin"])
    assert.equal(compose.services[name].environment.NEXT_PUBLIC_API_BASE_URL, "/api/v1");
  for (const name of ["api", "bootstrap"]) {
    assert.equal(
      compose.services[name].environment.MEDIA_LOCAL_UPLOAD_DIR,
      "/var/lib/taskedin/media"
    );
    assert.equal(compose.services[name].environment.MEDIA_LOCAL_PUBLIC_PREFIX, "/uploads");
  }
  assert.equal(compose.services.public.environment.PUBLIC_SITE_URL, "${PUBLIC_SITE_URL:?required}");
  assert.equal(compose.services.public.environment.ADMIN_SITE_URL, "${ADMIN_SITE_URL:?required}");
  assert.equal(compose.services.admin.environment.PUBLIC_SITE_URL, "${PUBLIC_SITE_URL:?required}");
  assert.equal(compose.services.api.environment.PUBLIC_SITE_URL, "${PUBLIC_SITE_URL:?required}");
  assert.doesNotMatch(composeText, /ODoo_SYNC_ENABLED/);
});

test("containers apply non-root and least-privilege controls", () => {
  for (const name of [...appServices, "bootstrap"]) {
    assert.equal(String(compose.services[name].user), "1000:1000");
    assert.deepEqual(compose.services[name].cap_drop, ["ALL"]);
    assert.ok(compose.services[name].security_opt.includes("no-new-privileges:true"));
    assert.equal(compose.services[name].privileged, undefined);
  }
  assert.equal(compose.services.bootstrap.profiles.includes("tools"), true);
  assert.equal(compose.services.bootstrap.restart, "no");
  assert.equal(compose.services.bootstrap.command, undefined);
  assert.doesNotMatch(composeText, /docker\.sock|:\s*\/\s*(?:\n|$)/);
});

test("every long-running service has bounded resources and rotating logs", () => {
  for (const name of allRuntimeServices) {
    const service = compose.services[name];
    assert.ok(service.mem_limit);
    assert.ok(service.cpus);
    assert.equal(service.logging.driver, "json-file");
    assert.equal(service.logging.options["max-size"], "10m");
    assert.equal(String(service.logging.options["max-file"]), "3");
    assert.equal(service.restart, "unless-stopped");
    assert.ok(service.stop_grace_period);
    assert.ok(service.healthcheck);
  }
});

test("public SSR service has one CPU available", () => {
  assert.equal(Number(compose.services.public.cpus), 1);
});

test("data images are immutable and Redis persistence is protected", () => {
  assert.equal(
    compose.services.postgres.image,
    "postgres:16.15-bookworm@sha256:bb3e1a57e5407e0a5280b4211980a5e537f4abd234a87014ac979849a78dd825"
  );
  assert.equal(
    compose.services.redis.image,
    "redis:7.4.11-bookworm@sha256:71da9275c5f3fcb97d0fa0c8c5b36cc995327265420f17a04bfd544f458059f7"
  );
  assert.doesNotMatch(composeText, /image:\s*[^\n]*:latest/);
  assert.deepEqual(compose.services.redis.entrypoint, [
    "/bin/sh",
    "/usr/local/lib/taskedin/redis-entrypoint.sh"
  ]);
  assert.equal(compose.services.redis.command, undefined);
  assert.ok(
    compose.services.redis.volumes.includes(
      "./redis-entrypoint.sh:/usr/local/lib/taskedin/redis-entrypoint.sh:ro"
    )
  );
  assert.ok(compose.services.redis.tmpfs.includes("/run/taskedin-redis:uid=0,gid=0,mode=0700"));
  assert.doesNotMatch(composeText, /--requirepass|sh\s+-c/);
  assert.match(redisEntrypoint, /appendonly yes/);
  assert.match(redisEntrypoint, /appendfsync everysec/);
  assert.match(redisEntrypoint, /maxmemory 256mb/);
  assert.match(redisEntrypoint, /maxmemory-policy noeviction/);
  assert.match(
    redisEntrypoint,
    /exec \/usr\/local\/bin\/docker-entrypoint\.sh redis-server "\$config_path"/
  );
});

test("database initialization separates administrator and application roles", () => {
  assert.equal(compose.services.postgres.environment.POSTGRES_USER, "postgres");
  assert.equal(compose.services.postgres.environment.POSTGRES_DB, "postgres");
  assert.equal(
    compose.services.postgres.environment.POSTGRES_INITDB_ARGS,
    "--auth-host=scram-sha-256 --auth-local=trust"
  );
  assert.match(
    initSql,
    /CREATE ROLE taskedin_staging LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION/
  );
  assert.match(initSql, /CREATE DATABASE taskedin_staging OWNER taskedin_staging/);
  assert.match(initSql, /\\getenv app_password TASKEDIN_DATABASE_PASSWORD/);
  assert.doesNotMatch(initSql, /PASSWORD\s+'[^']+'/);
  assert.match(
    compose.services.postgres.healthcheck.test.join(" "),
    /-h 127\.0\.0\.1 -U taskedin_staging -d taskedin_staging/
  );
});

test("Docker build pins the native ABI inputs and exposes all image targets", () => {
  assert.match(
    dockerfile,
    /node:22\.23\.2-bookworm-slim@sha256:83f487e0a63425e5b4d146fb5e5be574bcbe1b7b843d3ebafdd95eaf7767a7e5/
  );
  assert.match(dockerfile, /LIBVIPS_VERSION=8\.18\.8/);
  assert.match(nativeBuild, /7871fc98498d90879d866b7de46cb52209dc859de7662dd6f596e7b0ff95014b/);
  assert.match(dockerfile, /SHARP_FORCE_GLOBAL_LIBVIPS=1/);
  assert.match(dockerfile, /node infrastructure\/self-hosted\/build-sharp-from-source\.mjs/);
  assert.doesNotMatch(dockerfile, /pnpm (?:--recursive )?rebuild sharp/);
  assert.match(
    dockerfile,
    /npm install --prefix \/opt\/taskedin-native-tools node-gyp@11\.5\.0 node-addon-api@8\.5\.0/
  );
  assert.match(dockerfile, /node infrastructure\/self-hosted\/verify-native-build-tools\.mjs/);
  assert.match(nativeToolCheck, /packageVersion\(sharpRequire, "node-addon-api"\)/);
  assert.match(nativeToolCheck, /11\.5\.0/);
  assert.match(nativeToolCheck, /8\.5\.0/);
  assert.match(dockerfile, /COREPACK_HOME=\/opt\/corepack/);
  assert.match(dockerfile, /COPY --from=build \/opt\/corepack\/ \/opt\/corepack\//);
  assert.match(nativeBuild, /-O2 -march=x86-64 -mtune=generic/);
  for (const option of [
    "highway=disabled",
    "orc=disabled",
    "cgif=disabled",
    "jpeg=enabled",
    "png=enabled",
    "webp=enabled",
    "tiff=enabled",
    "heif=enabled",
    "rsvg=enabled"
  ])
    assert.match(nativeBuild, new RegExp(`-D${option}`));
  for (const target of ["public", "admin", "api", "worker", "bootstrap"])
    assert.match(dockerfile, new RegExp(`AS ${target}(?:\\s|$)`, "m"));
  assert.match(
    dockerfile,
    /COPY infrastructure\/scripts\/same-origin-proxy-config\.mjs infrastructure\/scripts\/build-public-style-assets\.mjs infrastructure\/scripts\/run-next-with-root-env\.mjs infrastructure\/scripts\/root-environment-path\.mjs infrastructure\/scripts\/next-security-headers\.mjs \.\/infrastructure\/scripts\//
  );
  assert.doesNotMatch(dockerfile, /COPY\s+\.\s+\./);
});

test("functional probes rasterize SVG and identify the worker behind init", () => {
  assert.match(runtimeProbe, /const loadedAddon = sourceAddonFromCache\(/);
  assert.match(runtimeProbe, /execFileSync\("ldd"/);
  assert.match(runtimeProbe, /resolveSharedSharpContract\(apiRequire\)/);
  assert.match(runtimeProbe, /await probeNextImages\(sharp\)/);
  assert.match(runtimeProbe, /sharp\(svg\)\.png\(\)\.toBuffer\(\)/);
  assert.match(runtimeProbe, /svgPng/);
  assert.match(healthcheck, /\/proc/);
  assert.match(healthcheck, /src\/index\.ts/);
  assert.doesNotMatch(healthcheck, /process\.kill\(1, 0\)/);
});

test("runtime health checks avoid CMS-render latency and tolerate measured worker startup cost", () => {
  assert.deepEqual(compose.services.public.healthcheck.test, [
    "CMD",
    "node",
    "infrastructure/self-hosted/healthcheck.mjs",
    "http",
    "http://127.0.0.1:3000/brand/taskedin-favicon.png"
  ]);
  assert.equal(compose.services.public.healthcheck.timeout, "5s");
  assert.equal(compose.services.worker.healthcheck.timeout, "12s");
  assert.match(healthcheck, /function bounded\(operation, milliseconds = 5000\)/);
});

test("Docker context is allowlisted and rejects sensitive/generated files at every depth", () => {
  for (const allow of [
    "!package.json",
    "!pnpm-lock.yaml",
    "!pnpm-workspace.yaml",
    "!apps/**",
    "!packages/**",
    "!infrastructure/scripts/same-origin-proxy-config.mjs",
    "!infrastructure/scripts/build-public-style-assets.mjs",
    "!infrastructure/scripts/run-next-with-root-env.mjs",
    "!infrastructure/scripts/root-environment-path.mjs",
    "!infrastructure/self-hosted/**"
  ])
    assert.match(
      dockerignore,
      new RegExp(`^${allow.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "m")
    );
  assert.doesNotMatch(dockerignore, /^!infrastructure\/scripts\/\*\*$/m);
  for (const deny of [
    "**/.env*",
    "**/.git/**",
    "**/node_modules/**",
    "**/.next/**",
    "**/generated/**",
    "**/local-uploads/**",
    "**/uploads/**",
    "**/*report*.md"
  ])
    assert.ok(dockerignore.split(/\r?\n/).includes(deny));
});

test("authored Markdown stays outside re-included app and package context", () => {
  const rules = dockerignore.split(/\r?\n/);
  const markdownRule = "**/*.[mM][dD]";
  assert.ok(rules.includes(markdownRule));
  assert.ok(rules.indexOf(markdownRule) > rules.indexOf("!apps/**"));
  assert.ok(rules.indexOf(markdownRule) > rules.indexOf("!packages/**"));
  for (const path of [
    "apps/backend-api/README.md",
    "apps/public-website/private.MD",
    "packages/media/operations.Md",
    "packages/integrations/odoo/notes.mD"
  ]) {
    assert.equal(matchesGlob(path, markdownRule), true, `${path} must match the deny rule`);
  }
});
