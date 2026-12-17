import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as gateway from "./gateway-config.mjs";

const options = { publicHost: "public.example.invalid", adminHost: "admin.example.invalid" };
const servers = (config) =>
  [...config.matchAll(/^server \{\n([\s\S]*?)^\}/gm)].map((match) => match[1]);

function locationBody(server, marker) {
  const start = server.indexOf(`  ${marker} {`);
  assert.notEqual(start, -1, `missing ${marker}`);
  const openingBrace = server.indexOf(" {\n", start) + 1;
  let depth = 0;
  for (let index = openingBrace; index < server.length; index += 1) {
    if (server[index] === "{") depth += 1;
    if (server[index] === "}") depth -= 1;
    if (depth === 0) return server.slice(openingBrace + 1, index);
  }
  assert.fail(`unterminated ${marker}`);
}

function applicationSandboxPermissionsPolicy() {
  const source = readFileSync(
    new URL(
      "../../apps/public-website/src/app/%255F_sandbox/custom-code/custom-code-response.ts",
      import.meta.url
    ),
    "utf8"
  );
  const declaration = source.match(/const permissionsPolicy = (\[[\s\S]*?\])\.join\(", "\);/u);
  assert.ok(declaration, "the application sandbox response must define its deny policy");
  return JSON.parse(declaration[1]).join(", ");
}

function effectiveProxiedHeaders(server, location, upstreamHeaders) {
  const headers = new Headers(upstreamHeaders);
  const serverDirectives = server.slice(0, server.indexOf("  location"));
  for (const [, name] of `${serverDirectives}\n${location}`.matchAll(
    /proxy_hide_header ([\w-]+);/gu
  )) {
    headers.delete(name);
  }
  // Nginx inherits server add_header directives only when the location declares none.
  const additions = /add_header /u.test(location) ? location : serverDirectives;
  for (const [, name, value] of additions.matchAll(/add_header ([\w-]+) "([^"]*)" always;/gu)) {
    headers.append(name, value);
  }
  return headers;
}

test("gateway CSP owns framing only and preserves application nonce policy ownership", () => {
  const headers = gateway.renderDocumentSecurityHeaders({
    adminPreviewOrigin: `https://${options.adminHost}`,
    preview: false
  });

  assert.match(headers, /Content-Security-Policy "frame-ancestors 'none'" always;/);
  assert.doesNotMatch(headers, /script-src|style-src|unsafe-inline|default-src|frame-src/);
  assert.match(headers, /add_header X-Frame-Options "DENY" always;/);
  assert.match(headers, /add_header Cross-Origin-Opener-Policy "same-origin" always;/);
  assert.match(headers, /add_header Cross-Origin-Resource-Policy "same-origin" always;/);
});

test("Admin Preview changes only framing/isolation policy to the exact validated Admin origin", () => {
  const adminPreviewOrigin = `https://${options.adminHost}`;
  const normal = gateway.renderDocumentSecurityHeaders({ adminPreviewOrigin, preview: false });
  const preview = gateway.renderDocumentSecurityHeaders({ adminPreviewOrigin, preview: true });

  assert.match(preview, /frame-ancestors https:\/\/admin\.example\.invalid/);
  assert.doesNotMatch(
    preview,
    /X-Frame-Options|Cross-Origin-Opener-Policy|Cross-Origin-Resource-Policy/
  );
  assert.equal(
    normal
      .replace("frame-ancestors 'none'", `frame-ancestors ${adminPreviewOrigin}`)
      .replace(/^.*X-Frame-Options.*\n?/m, "")
      .replace(/^.*Cross-Origin-Opener-Policy.*\n?/m, "")
      .replace(/^.*Cross-Origin-Resource-Policy.*\n?/m, "")
      .trim(),
    preview.trim()
  );

  for (const origin of [
    "http://admin.example.invalid",
    "https://admin.example.invalid/path",
    "https://user@admin.example.invalid",
    "https://admin.example.invalid\nframe-ancestors *"
  ]) {
    assert.throws(
      () => gateway.renderDocumentSecurityHeaders({ adminPreviewOrigin: origin, preview: true }),
      /origin/i
    );
  }
});

test("gateway owns non-duplicated browser policy and environment-specific HSTS", () => {
  const staging = gateway.renderGateway({ ...options, phase: "https" });
  const production = gateway.renderGateway({
    ...options,
    deploymentEnvironment: "production",
    phase: "https"
  });

  assert.match(staging, /Strict-Transport-Security "max-age=86400" always;/);
  assert.doesNotMatch(staging, /includeSubDomains|preload/);
  assert.match(
    production,
    /Strict-Transport-Security "max-age=31536000; includeSubDomains" always;/
  );
  assert.doesNotMatch(production, /preload/);
  assert.throws(
    () => gateway.renderGateway({ ...options, deploymentEnvironment: "preview", phase: "https" }),
    /environment/i
  );

  for (const block of servers(staging).slice(4)) {
    for (const header of [
      "X-Powered-By",
      "X-Content-Type-Options",
      "Referrer-Policy",
      "Permissions-Policy",
      "Cross-Origin-Opener-Policy",
      "Cross-Origin-Resource-Policy"
    ]) {
      assert.match(block, new RegExp(`proxy_hide_header ${header};`));
    }
    assert.doesNotMatch(block, /proxy_hide_header Content-Security-Policy;/);
    assert.match(
      block,
      /Permissions-Policy "accelerometer=\(\), camera=\(\), geolocation=\(\), gyroscope=\(\), magnetometer=\(\), microphone=\(\), payment=\(\), usb=\(\)" always;/
    );
  }
});

test("generated public and Admin documents deny framing except exact public Admin Preview", () => {
  const config = gateway.renderGateway({ ...options, phase: "https" });
  const [publicServer, adminServer] = servers(config).slice(4);
  const publicRoot = locationBody(publicServer, "location /");
  const adminRoot = locationBody(adminServer, "location /");
  const preview = locationBody(publicServer, "location = /admin-preview");

  for (const root of [publicRoot, adminRoot]) {
    assert.match(root, /Content-Security-Policy/);
    assert.match(root, /frame-ancestors 'none'/);
    assert.match(root, /X-Frame-Options "DENY"/);
    assert.match(root, /Cross-Origin-Opener-Policy "same-origin"/);
  }
  assert.match(preview, /frame-ancestors https:\/\/admin\.example\.invalid/);
  assert.doesNotMatch(preview, /X-Frame-Options|Cross-Origin-Opener-Policy/);
  assert.doesNotMatch(adminServer, /frame-ancestors https:\/\/admin\.example\.invalid/);
});

test("gateway framing policy does not override application-owned frame sources", () => {
  const config = gateway.renderGateway({ ...options, phase: "https" });
  const [publicServer, adminServer] = servers(config).slice(4);
  const publicRoot = locationBody(publicServer, "location /");
  const adminRoot = locationBody(adminServer, "location /");

  assert.doesNotMatch(adminRoot, /frame-src/);
  assert.doesNotMatch(publicRoot, /frame-src/);
  assert.match(adminRoot, /frame-ancestors 'none'/);
  assert.match(publicRoot, /frame-ancestors 'none'/);
});

test("the sandboxed Custom Code document retains its application-owned CSP and framing", () => {
  const config = gateway.renderGateway({ ...options, phase: "https" });
  const publicServer = servers(config)[4];
  const sandbox = locationBody(publicServer, "location ^~ /__sandbox/custom-code/");

  assert.match(sandbox, /Cache-Control "no-store"/);
  assert.match(sandbox, /proxy_pass http:\/\/127\.0\.0\.1:3100;/);
  assert.doesNotMatch(
    sandbox,
    /Content-Security-Policy|X-Frame-Options|Cross-Origin-Opener-Policy/
  );
  assert.doesNotMatch(config, /Content-Security-Policy-Report-Only|require-trusted-types-for/);
  assert.match(config, /Trusted Types report-only is intentionally omitted[^\n]+srcDoc/);
});

test("effective gateway sandbox headers retain every application-denied browser capability", () => {
  const publicServer = servers(gateway.renderGateway({ ...options, phase: "https" }))[4];
  const sandbox = locationBody(publicServer, "location ^~ /__sandbox/custom-code/");
  const applicationPolicy = applicationSandboxPermissionsPolicy();
  const contentSecurityPolicy = "default-src 'none'; frame-ancestors 'self'; sandbox allow-scripts";
  const effective = effectiveProxiedHeaders(publicServer, sandbox, {
    "Content-Security-Policy": contentSecurityPolicy,
    "Permissions-Policy": applicationPolicy,
    "X-Frame-Options": "SAMEORIGIN"
  });

  assert.deepEqual(
    effective.get("Permissions-Policy").split(", ").sort(),
    applicationPolicy.split(", ").sort()
  );
  assert.equal(effective.get("Content-Security-Policy"), contentSecurityPolicy);
  assert.equal(effective.get("X-Frame-Options"), "SAMEORIGIN");
  assert.equal(effective.get("Cache-Control"), "no-store");
});

test("the full sandbox capability policy stays scoped to the sandbox response", () => {
  const applicationPolicy = applicationSandboxPermissionsPolicy();
  const baseline =
    "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()";
  for (const server of servers(gateway.renderGateway({ ...options, phase: "https" })).slice(4)) {
    for (const marker of ["location /", "location /uploads/", "location /api/v1/"]) {
      const effective = effectiveProxiedHeaders(server, locationBody(server, marker), {
        "Permissions-Policy": applicationPolicy
      });
      assert.equal(effective.get("Permissions-Policy"), baseline);
    }
  }
});
