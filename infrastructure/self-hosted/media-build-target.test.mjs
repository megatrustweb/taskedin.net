import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";
import test from "node:test";
import adminConfig from "../../apps/admin-dashboard/next.config.mjs";
import publicConfig from "../../apps/public-website/next.config.mjs";
import { validMediaBuildTarget } from "./check-media-build-target.mjs";

const check = fileURLToPath(new URL("check-media-build-target.mjs", import.meta.url));
const origin = "https://media.example.invalid";
const bucket = `${origin}/cms-assets/public`;

function preflight(target) {
  return spawnSync(process.execPath, [check], {
    encoding: "utf8",
    env: target === undefined ? {} : { MEDIA_PROXY_TARGET: target },
    timeout: 5000
  });
}

async function destinations(target) {
  const { API_PROXY_TARGET, MEDIA_PROXY_TARGET } = process.env;
  const previous = { API_PROXY_TARGET, MEDIA_PROXY_TARGET };
  try {
    process.env.API_PROXY_TARGET = "http://api:4000";
    if (target === undefined) delete process.env.MEDIA_PROXY_TARGET;
    else process.env.MEDIA_PROXY_TARGET = target;

    const list = async (config) => (await config.rewrites()).map((rule) => rule.destination);
    return [await list(publicConfig), await list(adminConfig)];
  } finally {
    for (const key of ["API_PROXY_TARGET", "MEDIA_PROXY_TARGET"]) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
}

function expectedRoutes(base) {
  return [
    "http://api:4000/api/v1/:path*",
    `${base}/public-design/:key.:ext`,
    `${base}/media/:key.:ext`,
    `${base}/:path*`
  ];
}

test("the build stage validates the media target before compiling both applications", () => {
  const file = readFileSync(new URL("Dockerfile", import.meta.url), "utf8");
  const build = file.split(" AS build")[1].split(/^FROM /mu)[0];
  assert.match(
    build,
    /ARG MEDIA_PROXY_TARGET=\r?\nRUN node infrastructure\/self-hosted\/check-media-build-target\.mjs &&/u
  );
  for (const name of ["public-website", "admin-dashboard"]) {
    assert.ok(
      build.indexOf(`pnpm --filter @taskedin/${name} build`) >
        build.indexOf("ARG MEDIA_PROXY_TARGET=")
    );
  }
  assert.doesNotMatch(file.split(" AS runtime-base")[1], /MEDIA_PROXY_TARGET/u);
});

test("an omitted or empty target keeps the existing API and gateway routes", async () => {
  for (const value of [undefined, ""]) {
    assert.equal(validMediaBuildTarget(value), true);
    assert.deepEqual(await destinations(value), [
      expectedRoutes("http://api:4000/uploads"),
      ["http://api:4000/api/v1/:path*"]
    ]);
  }
});

test("an HTTPS base resolves managed aliases before the fallback and preserves the API", async () => {
  for (const base of [origin, bucket, bucket + "/"]) {
    assert.equal(validMediaBuildTarget(base), true);
    const expected = expectedRoutes(base.replace(/\/$/u, ""));
    assert.deepEqual(await destinations(base), [expected, expected]);
  }
});

test("invalid media build inputs cannot change the host or the rewrite syntax", () => {
  for (const value of [
    " ",
    "http://media.example.invalid",
    "https://user:private-value@media.example.invalid",
    "https://127.0.0.1",
    "https://[::1]",
    "https://localhost",
    "https://app.localhost",
    "https://api:4000/uploads",
    `${origin}/../private`,
    `${origin}/%2e%2e/private`,
    `${origin}/:path*`,
    `${origin}/a//b`,
    `${origin}/media?signature=private-value`,
    `${origin}/media#private-value`,
    `${origin}/media\n`
  ]) {
    assert.equal(validMediaBuildTarget(value), false);
  }
});

test("the build check exits on bad input without echoing the value", () => {
  for (const value of [undefined, "", bucket]) assert.equal(preflight(value).status, 0);
  const result = preflight(`${origin}/media?signature=private-value`);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /MEDIA_PROXY_TARGET/u);
  assert.doesNotMatch(result.stderr + result.stdout, /private-value|example\.invalid/u);
});
