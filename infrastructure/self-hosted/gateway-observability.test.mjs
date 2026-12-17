import assert from "node:assert/strict";
import test from "node:test";
import { renderGateway } from "./gateway-config.mjs";

const options = {
  publicHost: "public.example.invalid",
  adminHost: "admin.example.invalid",
  phase: "https"
};

test("gateway records request and upstream durations without credentials or visitor identifiers", () => {
  const config = renderGateway(options);
  const format = config.match(/log_format taskedin_performance[^\n]*;/)?.[0];
  assert.ok(format, "performance log format is missing");
  for (const field of [
    "$request_id",
    "$request_time",
    "$upstream_connect_time",
    "$upstream_header_time",
    "$upstream_response_time",
    "$upstream_status",
    "$taskedin_log_site",
    "$taskedin_log_rsc",
    "$taskedin_log_prefetch",
    "$taskedin_log_response_type"
  ]) {
    assert.ok(format.includes(field), `${field} is missing`);
  }
  assert.doesNotMatch(
    format,
    /\$(?:request_uri|args|query_string|request_body|remote_addr|http_cookie|http_authorization|http_user_agent|http_referer)\b/
  );
  assert.match(config, /public\.example\.invalid public;/);
  assert.match(config, /admin\.example\.invalid admin;/);
  assert.match(config, /map \$server_name \$taskedin_log_site/);
  assert.match(config, /map \$request_method \$taskedin_log_method/);
});

test("gateway owns request IDs on both sides of the upstream boundary", () => {
  const config = renderGateway(options);
  assert.equal((config.match(/proxy_set_header X-Request-ID \$request_id;/g) ?? []).length, 2);
  assert.equal((config.match(/proxy_hide_header X-Request-ID;/g) ?? []).length, 2);
  assert.ok(config.includes('add_header X-Request-ID "$request_id" always;'));
  assert.doesNotMatch(config, /X-Request-ID \$http_/);
});

test("performance logging inherits existing sensitive-location exclusions", () => {
  const config = renderGateway(options);
  const serverCount = (config.match(/^server \{/gm) ?? []).length;
  assert.equal(
    (
      config.match(
        /access_log \/var\/log\/nginx\/taskedin-staging-performance\.log taskedin_performance;/g
      ) ?? []
    ).length,
    serverCount
  );
  assert.match(config, /location \^~ \/app-download\/ \{[\s\S]*?access_log off;/);
  assert.match(config, /public-revalidate[^\n]*\{[\s\S]*?access_log off;/);
  assert.match(config, /public-warmup-manifest[^\n]*\{[\s\S]*?access_log off;/);
  assert.match(config, /log_format taskedin_staging_safe escape=json/);
  assert.match(config, /Cache-Control "no-store" always;/);
});
