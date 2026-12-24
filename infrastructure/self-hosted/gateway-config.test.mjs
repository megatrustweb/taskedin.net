import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath, URL } from "node:url";
import test from "node:test";
import { renderGateway } from "./gateway-config.mjs";

const options = { publicHost: "public.example.invalid", adminHost: "admin.example.invalid" };
const servers = (config) => [...config.matchAll(/^server \{\n([\s\S]*?)^\}/gm)].map((m) => m[1]);

function locationBody(server, marker, { prefix = false } = {}) {
  const start = server.indexOf(prefix ? `  ${marker}` : `  ${marker} {`);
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

test("rejects malformed, injected, duplicate and non-DNS hosts before rendering", () => {
  for (const host of [
    "",
    null,
    42,
    "localhost",
    "127.0.0.1",
    "EXAMPLE.invalid",
    "a.invalid.",
    "a..invalid",
    "a_b.invalid",
    "*.invalid",
    "https://a.invalid",
    "a.invalid:443",
    "user@a.invalid",
    "a.invalid/path",
    "a.invalid\nreturn 200;",
    "a.invalid;#",
    "a.invalid\n",
    "a.invalid\r",
    "a.invalid\r\n",
    "a.invalid\u2028",
    "a.invalid\u2029",
    " a.invalid",
    "a.invalid ",
    "-a.invalid",
    "a-.invalid",
    "é.invalid",
    `${"a".repeat(64)}.invalid`,
    `${"a".repeat(63)}.${"a".repeat(63)}.${"a".repeat(63)}.${"a".repeat(62)}`
  ]) {
    for (const field of ["publicHost", "adminHost"]) {
      assert.throws(() => renderGateway({ ...options, [field]: host, phase: "https" }), /Invalid/);
    }
  }
  assert.throws(
    () => renderGateway({ ...options, adminHost: options.publicHost, phase: "https" }),
    /distinct/
  );
  for (const phase of [undefined, "HTTPS", "http", "challenge;", null]) {
    assert.throws(() => renderGateway({ ...options, phase }), /phase/);
  }
});

test("accepts DNS label and total-length boundaries", () => {
  const publicHost = `${"a".repeat(63)}.${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(61)}`;
  assert.equal(publicHost.length, 253);
  assert.match(
    renderGateway({ ...options, publicHost, phase: "challenge" }),
    /server_name a{63}\./
  );
});

test("challenge phase exposes only the ACME directory, never applications or TLS", () => {
  const config = renderGateway({ ...options, phase: "challenge" });
  const blocks = servers(config);
  assert.equal(blocks.length, 3);
  assert.match(blocks[0], /listen 80 default_server;/);
  assert.match(blocks[0], /listen \[::\]:80 default_server;/);
  assert.match(blocks[0], /return 444;/);
  assert.doesNotMatch(config, /proxy_pass|ssl_certificate|listen 443/);
  for (const block of blocks.slice(1)) {
    assert.match(
      block,
      /location \^~ \/\.well-known\/acme-challenge\/ \{\s+root \/var\/lib\/taskedin\/acme;/
    );
    assert.match(block, /try_files \$uri =404;/);
    assert.match(block, /location \/ \{\s+return 503;/);
  }
});

test("HTTPS uses fixed redirects, certificate paths and fail-closed Host/SNI selection", () => {
  const config = renderGateway({ ...options, phase: "https" });
  const blocks = servers(config);
  assert.equal(blocks.length, 6);
  assert.match(blocks[3], /listen 443 ssl http2 default_server;/);
  assert.match(blocks[3], /listen \[::\]:443 ssl http2 default_server;/);
  assert.match(blocks[3], /ssl_reject_handshake on;/);
  assert.match(blocks[3], /return 444;/);
  for (const [index, host] of Object.values(options).entries()) {
    assert.ok(blocks[index + 1].includes(`return 308 https://${host}$request_uri;`));
    const block = blocks[index + 4];
    assert.ok(block.includes(`ssl_certificate /etc/letsencrypt/live/${host}/fullchain.pem;`));
    assert.ok(block.includes(`ssl_certificate_key /etc/letsencrypt/live/${host}/privkey.pem;`));
    assert.ok(block.includes(`if ($host != ${host}) { return 444; }`));
    assert.ok(block.includes(`if ($ssl_server_name != ${host}) { return 444; }`));
    assert.match(block, /ssl_protocols TLSv1\.2 TLSv1\.3;/);
    assert.match(block, /client_max_body_size 110m;/);
  }
});

test("browser TLS advertises HTTP/2 while upstream proxying remains HTTP/1.1", () => {
  const config = renderGateway({ ...options, phase: "https" });
  for (const block of servers(config).slice(4)) {
    assert.match(block, /listen 443 ssl http2;/);
    assert.match(block, /listen \[::\]:443 ssl http2;/);
    assert.match(block, /proxy_http_version 1\.1;/);
  }
});

test("media uploads have a narrow per-source connection ceiling", () => {
  const config = renderGateway({ ...options, phase: "https" });

  assert.match(config, /limit_conn_zone \$binary_remote_addr zone=taskedin_media_upload:10m;/);
  for (const block of servers(config).slice(4)) {
    const upload = locationBody(block, "location = /api/v1/media/upload");
    assert.match(upload, /limit_conn taskedin_media_upload 2;/);
    assert.match(upload, /limit_conn_status 429;/);
    assert.match(upload, /proxy_pass http:\/\/127\.0\.0\.1:4100;/);
  }
});

test("deployed API documentation paths fail closed at the gateway", () => {
  const config = renderGateway({ ...options, phase: "https" });

  for (const block of servers(config).slice(4)) {
    const docs = locationBody(
      block,
      "location ~* ^/api/v1/(?:docs(?:/.*)?|docs-(?:json|yaml)|openapi(?:\\.(?:json|ya?ml))?|swagger(?:/.*)?)$"
    );
    assert.match(docs, /access_log off;/);
    assert.match(docs, /return 404;/);
    assert.doesNotMatch(docs, /proxy_pass/);
  }
});

test("the internal public warmup manifest is denied on both external hosts", () => {
  for (const block of servers(renderGateway({ ...options, phase: "https" })).slice(4)) {
    const location = locationBody(
      block,
      'location ~* "^/api/v1/internal/public-warmup-manifest(?:/|$)"'
    );
    assert.match(location, /return 404;/);
    assert.match(location, /access_log off;/);
    assert.doesNotMatch(location, /proxy_pass/);
  }
});

test("the signed public revalidation callback is denied on both external hosts", () => {
  for (const block of servers(renderGateway({ ...options, phase: "https" })).slice(4)) {
    const location = locationBody(block, 'location ~* "^/api/internal/public-revalidate(?:/|$)"');
    assert.match(location, /return 404;/);
    assert.match(location, /access_log off;/);
    assert.doesNotMatch(location, /proxy_pass/);
  }
});

test("TLS locations separate immutable assets from mutable documents, API, and media", () => {
  const config = renderGateway({ ...options, phase: "https" });
  for (const [index, block] of servers(config).slice(4).entries()) {
    const staticAssets = locationBody(block, "location ^~ /_next/static/");
    assert.match(staticAssets, /Cache-Control "public, max-age=31536000, immutable" always;/);
    assert.doesNotMatch(staticAssets, /no-store/);
    assert.match(staticAssets, new RegExp(`proxy_pass http://127\\.0\\.0\\.1:${3100 + index};`));

    const immutableUploads = locationBody(block, 'location ~* "^/uploads/', { prefix: true });
    const pattern = block.match(/location ~\* "(\^\/uploads\/[^"]+)" \{/);
    assert.ok(pattern);
    const immutablePath = new RegExp(pattern[1], "i");
    const checksum = "a".repeat(64);
    assert.match("/uploads/public-design/" + checksum + ".webp", immutablePath);
    assert.match("/uploads/public-design/" + checksum + "/شعار-320w.webp", immutablePath);
    assert.doesNotMatch("/uploads/media/" + checksum + "/logo.webp", immutablePath);
    assert.doesNotMatch("/uploads/public-design/short/logo.webp", immutablePath);
    assert.match(immutableUploads, /Cache-Control "public, max-age=31536000, immutable" always;/);
    assert.doesNotMatch(immutableUploads, /no-store/);
    assert.match(immutableUploads, /proxy_pass http:\/\/127\.0\.0\.1:4100;/);

    const mutableUploads = locationBody(block, "location /uploads/");
    assert.match(mutableUploads, /Cache-Control "public, max-age=0, must-revalidate" always;/);
    assert.doesNotMatch(mutableUploads, /immutable|no-store/);

    for (const marker of ["location = /api/v1", "location /api/v1/", "location /"]) {
      const dynamic = locationBody(block, marker);
      assert.match(dynamic, /Cache-Control "no-store" always;/);
      assert.doesNotMatch(dynamic, /immutable/);
    }
  }

  const publicBlock = servers(config)[4];
  assert.match(
    locationBody(publicBlock, "location = /admin-preview"),
    /Cache-Control "no-store" always;/
  );
  assert.match(
    locationBody(publicBlock, "location ^~ /app-download/"),
    /Cache-Control "no-store" always;/
  );
});

test("only content-hashed CSS receives immutable caching and errors do not inherit it", () => {
  const publicBlock = servers(renderGateway({ ...options, phase: "https" }))[4];
  const marker = 'location ~ "^/_taskedin/styles/[a-z0-9-]+\\.[a-f0-9]{16}\\.css$"';
  const styles = locationBody(publicBlock, marker);
  assert.match(styles, /Cache-Control "public, max-age=31536000, immutable";/);
  assert.doesNotMatch(styles, /Cache-Control [^\n]*always;/);
  assert.match(styles, /X-Content-Type-Options "nosniff" always;/);
  assert.match(styles, /proxy_pass http:\/\/127\.0\.0\.1:3100;/);
  assert.doesNotMatch(styles, /proxy_cache on|proxy_store on/);
  const pattern = /^\/_taskedin\/styles\/[a-z0-9-]+\.[a-f0-9]{16}\.css$/;
  assert.ok(pattern.test("/_taskedin/styles/home.2a475ab49f883491.css"));
  for (const path of [
    "/_taskedin/styles/home.css",
    "/_taskedin/styles/home.2A475AB49F883491.css",
    "/_taskedin/styles/home.1234.css",
    "/_taskedin/styles/home.2a475ab49f883491.js"
  ]) {
    assert.equal(pattern.test(path), false);
  }
  assert.match(locationBody(publicBlock, "location /"), /Cache-Control "no-store" always;/);
});

test("staging robots policy remains on documents without forcing static assets to no-store", () => {
  const config = renderGateway({ ...options, phase: "https" });
  for (const block of servers(config).slice(4)) {
    for (const marker of ["location = /robots.txt", "location /api/v1/", "location /"]) {
      assert.match(
        locationBody(block, marker),
        /X-Robots-Tag "noindex, nofollow, noarchive" always;/
      );
    }
    const staticAssets = locationBody(block, "location ^~ /_next/static/");
    assert.doesNotMatch(staticAssets, /X-Robots-Tag|no-store/);
  }
});

test("HTTPS routes disable inherited Basic auth while retaining staging headers and staff API routing", () => {
  const config = renderGateway({ ...options, phase: "https" });
  for (const [index, block] of servers(config).slice(4).entries()) {
    const settings = block.slice(0, block.indexOf("  location"));
    assert.match(settings, /auth_basic off;/);
    assert.doesNotMatch(block, /auth_basic_user_file/);
    assert.match(settings, /satisfy all;/);
    assert.match(settings, /add_header X-Robots-Tag "noindex, nofollow, noarchive" always;/);
    assert.match(settings, /add_header Cache-Control "no-store" always;/);
    assert.match(settings, /add_header Referrer-Policy "no-referrer" always;/);
    assert.match(settings, /add_header X-Content-Type-Options "nosniff" always;/);
    assert.match(settings, /add_header Strict-Transport-Security "max-age=86400" always;/);
    assert.match(settings, /proxy_hide_header Strict-Transport-Security;/);
    const locations = block.slice(block.indexOf("  location"));
    assert.equal(locations.match(/^  location /gm)?.length, index === 0 ? 16 : 12);
    assert.doesNotMatch(locations, /auth_basic/);
    assert.match(
      locationBody(block, "location = /robots.txt"),
      /alias \/var\/lib\/taskedin\/gateway\/robots\.txt;/
    );
  }
  assert.match(config, /Content-Security-Policy/);
  assert.match(config, /frame-ancestors 'none'/);
  assert.match(config, /X-Frame-Options "DENY"/);
  assert.doesNotMatch(config, /includeSubDomains|preload/);
});

test("API and media preserve URIs and overwrite trusted headers without forwarding credentials or caching", () => {
  const config = renderGateway({ ...options, phase: "https" });
  for (const [index, block] of servers(config).slice(4).entries()) {
    for (const route of ["location = /api/v1", "location /api/v1/", "location /uploads/"]) {
      assert.match(locationBody(block, route), /proxy_pass http:\/\/127\.0\.0\.1:4100;/);
    }
    assert.match(
      locationBody(block, "location /"),
      new RegExp(`proxy_pass http://127\\.0\\.0\\.1:${3100 + index};`)
    );
    for (const line of [
      'proxy_set_header Authorization "";',
      'proxy_set_header Forwarded "";',
      "proxy_set_header X-Forwarded-For $remote_addr;",
      "proxy_set_header X-Real-IP $remote_addr;",
      "proxy_set_header X-Forwarded-Proto https;",
      "proxy_set_header Host $host;",
      "proxy_set_header X-Forwarded-Host $host;",
      "proxy_set_header X-Forwarded-Port 443;",
      "proxy_cache off;",
      "proxy_store off;",
      "proxy_connect_timeout 5s;",
      "proxy_read_timeout 120s;",
      "proxy_send_timeout 120s;"
    ])
      assert.ok(block.includes(line), line);
    assert.doesNotMatch(
      block,
      /proxy_set_header Cookie|proxy_hide_header Set-Cookie|proxy_cookie_|proxy_pass[^;]+4100\//
    );
  }
});

test("app downloads use caller-aware edge throttling and hide the server-only API", () => {
  const config = renderGateway({ ...options, phase: "https" });
  const blocks = servers(config);
  const publicBlock = blocks[4];
  const adminBlock = blocks[5];

  assert.equal(
    config.match(
      /limit_req_zone \$binary_remote_addr zone=taskedin_app_download:10m rate=100r\/m;/g
    )?.length,
    1
  );
  assert.doesNotMatch(config, /limit_req_zone \$(?:http_|proxy_)/);
  assert.match(
    config,
    /map \$limit_req_status \$taskedin_retry_after \{\s+default "";\s+REJECTED 60;\s+\}/
  );
  assert.doesNotMatch(config, /map \$status \$taskedin_retry_after/);

  assert.match(
    locationBody(publicBlock, "location ^~ /app-download/"),
    /access_log off;\s+limit_req zone=taskedin_app_download burst=20 nodelay;\s+limit_req_status 429;\s+proxy_pass http:\/\/127\.0\.0\.1:3100;/
  );
  assert.doesNotMatch(adminBlock, /limit_req zone=taskedin_app_download/);

  for (const block of [publicBlock, adminBlock]) {
    assert.match(
      locationBody(block, "location ~* ^/api/v1/public/app-download(?:/|$)"),
      /access_log off;\s+return 404;/
    );
    assert.match(
      locationBody(block, "location /api/v1/"),
      /proxy_pass http:\/\/127\.0\.0\.1:4100;/
    );
  }
});

test("logs exclude query strings and credentials and discard unsafe error diagnostics for every server", () => {
  for (const phase of ["challenge", "https"]) {
    const config = renderGateway({ ...options, phase });
    const log = config.match(/log_format[^;]+;/)[0];
    assert.deepEqual(log.match(/\$[a-z_0-9]+/g), [
      "$time_iso8601",
      "$remote_addr",
      "$request_method",
      "$uri",
      "$status",
      "$body_bytes_sent"
    ]);
    for (const block of servers(config)) {
      assert.match(
        block,
        /access_log \/var\/log\/nginx\/taskedin-staging-access\.log taskedin_staging_safe;/
      );
      assert.match(block, /error_log \/dev\/null crit;/);
      assert.match(block, /server_tokens off;/);
    }
  }
});

test("CLI renders to stdout and fails closed without echoing invalid inputs", () => {
  const path = fileURLToPath(new URL("gateway-config.mjs", import.meta.url));
  const valid = spawnSync(
    process.execPath,
    [path, options.publicHost, options.adminHost, "challenge"],
    { encoding: "utf8" }
  );
  assert.equal(valid.status, 0);
  assert.equal(valid.stderr, "");
  assert.equal(valid.stdout, renderGateway({ ...options, phase: "challenge" }));
  const production = spawnSync(
    process.execPath,
    [path, options.publicHost, options.adminHost, "https", "production"],
    { encoding: "utf8" }
  );
  assert.equal(production.status, 0);
  assert.equal(production.stderr, "");
  assert.equal(
    production.stdout,
    renderGateway({ ...options, deploymentEnvironment: "production", phase: "https" })
  );
  const invalid = spawnSync(
    process.execPath,
    [path, "secret-injection", options.adminHost, "https"],
    { encoding: "utf8" }
  );
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, "");
  assert.doesNotMatch(invalid.stderr, /secret-injection/);
});
