import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { customCodeSandboxPermissionsPolicy } from "../scripts/next-security-headers.mjs";
import { renderGatewayObservability } from "./gateway-observability.mjs";

function validateHost(host) {
  if (
    typeof host !== "string" ||
    host.length > 253 ||
    !host.includes(".") ||
    !/[a-z]/.test(host.split(".").at(-1)) ||
    !host.split(".").every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
  )
    throw new Error("Invalid DNS host");
}

const logging = `  server_tokens off;
  access_log /var/log/nginx/taskedin-staging-access.log taskedin_staging_safe;
  access_log /var/log/nginx/taskedin-staging-performance.log taskedin_performance;
  # Nginx error diagnostics may include token-bearing request lines.
  # Discard them; diagnose via safe access status/bytes and bounded health checks.
  error_log /dev/null crit;`;

const permissionsPolicy =
  "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()";

function hstsPolicy(deploymentEnvironment) {
  if (deploymentEnvironment === "production") return "max-age=31536000; includeSubDomains";
  if (deploymentEnvironment === "staging") return "max-age=86400";
  throw new Error("Invalid deployment environment");
}

function renderResponseHeaders({
  cacheControl = "no-store",
  cacheAlways = true,
  hsts,
  indent = "  ",
  permissions = permissionsPolicy,
  robots = true
} = {}) {
  return [
    'add_header X-Request-ID "$request_id" always;',
    robots ? 'add_header X-Robots-Tag "noindex, nofollow, noarchive" always;' : null,
    `add_header Cache-Control "${cacheControl}"${cacheAlways ? " always" : ""};`,
    'add_header X-Content-Type-Options "nosniff" always;',
    'add_header Referrer-Policy "no-referrer" always;',
    `add_header Permissions-Policy "${permissions}" always;`,
    "add_header Retry-After $taskedin_retry_after always;",
    hsts ? `add_header Strict-Transport-Security "${hsts}" always;` : null
  ]
    .filter(Boolean)
    .map((header) => `${indent}${header}`)
    .join("\n");
}

const httpHeaders = renderResponseHeaders();
const tlsLocationHeaders = (
  cacheControl,
  hsts,
  { permissions = permissionsPolicy, robots = true, cacheAlways = true } = {}
) =>
  renderResponseHeaders({ cacheControl, cacheAlways, hsts, indent: "    ", permissions, robots });

function validateHttpsOrigin(origin, label = "Admin Preview") {
  let url;
  try {
    url = new URL(origin);
  } catch {
    throw new Error(`Invalid ${label} origin`);
  }
  if (
    url.protocol !== "https:" ||
    url.origin !== origin ||
    url.port ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error(`Invalid ${label} origin`);
  }
  validateHost(url.hostname);
  return url.origin;
}

export function renderDocumentSecurityHeaders({
  adminPreviewOrigin,
  indent = "  ",
  preview = false
} = {}) {
  const validatedAdminOrigin = validateHttpsOrigin(adminPreviewOrigin);
  const frameAncestors = preview ? validatedAdminOrigin : "'none'";
  return [
    `add_header Content-Security-Policy "frame-ancestors ${frameAncestors}" always;`,
    preview ? null : 'add_header X-Frame-Options "DENY" always;',
    preview ? null : 'add_header Cross-Origin-Opener-Policy "same-origin" always;',
    preview ? null : 'add_header Cross-Origin-Resource-Policy "same-origin" always;'
  ]
    .filter(Boolean)
    .map((header) => `${indent}${header}`)
    .join("\n");
}

function hostChecks(host, port) {
  const escaped = host.replaceAll(".", "\\.");
  return `  if ($host != ${host}) { return 444; }
  if ($http_host !~ "^${escaped}(:${port})?$") { return 444; }`;
}

function httpServer(host, phase) {
  return `server {
  listen 80;
  listen [::]:80;
  server_name ${host};
${logging}
${httpHeaders}
${hostChecks(host, 80)}
  location ^~ /.well-known/acme-challenge/ {
    root /var/lib/taskedin/acme;
    default_type text/plain;
    try_files $uri =404;
  }
  location / {
    ${phase === "https" ? `return 308 https://${host}$request_uri;` : "return 503;"}
  }
}`;
}

function httpsServer(host, appPort, { adminHost, hsts, publicSite = false }) {
  const dynamicHeaders = tlsLocationHeaders("no-store", hsts);
  const sandboxHeaders = tlsLocationHeaders("no-store", hsts, {
    permissions: customCodeSandboxPermissionsPolicy
  });
  const documentSecurityHeaders = renderDocumentSecurityHeaders({
    adminPreviewOrigin: `https://${adminHost}`,
    indent: "    "
  });
  const documentHeaders = `${dynamicHeaders}\n${documentSecurityHeaders}`;
  const serverDocumentHeaders = `${renderResponseHeaders({ hsts })}\n${renderDocumentSecurityHeaders(
    {
      adminPreviewOrigin: `https://${adminHost}`
    }
  )}`;
  const previewHeaders = `${dynamicHeaders}\n${renderDocumentSecurityHeaders({
    adminPreviewOrigin: `https://${adminHost}`,
    indent: "    ",
    preview: true
  })}`;
  const immutableAssetHeaders = tlsLocationHeaders("public, max-age=31536000, immutable", hsts, {
    robots: false
  });
  const mutableMediaHeaders = tlsLocationHeaders("public, max-age=0, must-revalidate", hsts, {
    robots: false
  });
  const publicOnlyLocations = publicSite
    ? `  location ~ "^/_taskedin/styles/[a-z0-9-]+\\.[a-f0-9]{16}\\.css$" {
${tlsLocationHeaders("public, max-age=31536000, immutable", hsts, { robots: false, cacheAlways: false })}
    proxy_pass http://127.0.0.1:${appPort};
  }
  location ^~ /app-download/ {
${documentHeaders}
    access_log off;
    limit_req zone=taskedin_app_download burst=20 nodelay;
    limit_req_status 429;
    proxy_pass http://127.0.0.1:${appPort};
  }
  location ^~ /__sandbox/custom-code/ {
${sandboxHeaders}
    proxy_pass http://127.0.0.1:${appPort};
  }
  location = /admin-preview {
${previewHeaders}
    proxy_pass http://127.0.0.1:${appPort};
  }
`
    : "";
  return `server {
  listen 443 ssl http2;
  listen [::]:443 ssl http2;
  server_name ${host};
${logging}
${serverDocumentHeaders}
  ssl_certificate /etc/letsencrypt/live/${host}/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/${host}/privkey.pem;
  ssl_protocols TLSv1.2 TLSv1.3;
  ssl_session_tickets off;
${hostChecks(host, 443)}
  if ($ssl_server_name != ${host}) { return 444; }
  # Public staging access is approved; CMS sessions/RBAC remain enforced by the API.
  auth_basic off;
  satisfy all;
  client_max_body_size 110m;
  client_body_timeout 120s;
  send_timeout 120s;
  proxy_connect_timeout 5s;
  proxy_read_timeout 120s;
  proxy_send_timeout 120s;
  proxy_http_version 1.1;
  proxy_set_header Connection "";
  proxy_set_header X-Request-ID $request_id;
  proxy_set_header Host $host;
  proxy_set_header Authorization "";
  proxy_set_header Proxy-Authorization "";
  proxy_set_header Forwarded "";
  proxy_set_header X-Forwarded-For $remote_addr;
  proxy_set_header X-Real-IP $remote_addr;
  proxy_set_header X-Forwarded-Proto https;
  proxy_set_header X-Forwarded-Host $host;
  proxy_set_header X-Forwarded-Port 443;
  proxy_set_header X-Forwarded-Prefix "";
  proxy_cache off;
  proxy_store off;
  proxy_buffering off;
  proxy_request_buffering off;
  proxy_hide_header Cache-Control;
  proxy_hide_header X-Request-ID;
  proxy_hide_header Expires;
  proxy_hide_header X-Robots-Tag;
  proxy_hide_header Strict-Transport-Security;
  proxy_hide_header X-Powered-By;
  proxy_hide_header X-Content-Type-Options;
  proxy_hide_header Referrer-Policy;
  proxy_hide_header Permissions-Policy;
  proxy_hide_header Cross-Origin-Opener-Policy;
  proxy_hide_header Cross-Origin-Resource-Policy;
  expires off;
  # Trusted Types report-only is intentionally omitted because the current Custom Code preview assigns iframe srcDoc without an application-owned TrustedHTML policy.
  location = /robots.txt {
${dynamicHeaders}
    alias /var/lib/taskedin/gateway/robots.txt;
    default_type text/plain;
  }
  location = /api/v1 {
${dynamicHeaders}
    proxy_pass http://127.0.0.1:4100;
  }
  location = /api/v1/media/upload {
${dynamicHeaders}
    limit_conn taskedin_media_upload 2;
    limit_conn_status 429;
    proxy_pass http://127.0.0.1:4100;
  }
  location ~* "^/api/v1/internal/public-warmup-manifest(?:/|$)" {
${dynamicHeaders}
    access_log off;
    return 404;
  }

  location ~* "^/api/internal/public-revalidate(?:/|$)" {
${dynamicHeaders}
    access_log off;
    return 404;
  }
  location ~* ^/api/v1/(?:docs(?:/.*)?|docs-(?:json|yaml)|openapi(?:\\.(?:json|ya?ml))?|swagger(?:/.*)?)$ {
    access_log off;
    return 404;
  }
  location ~* ^/api/v1/public/app-download(?:/|$) {
${dynamicHeaders}
    access_log off;
    return 404;
  }
  location /api/v1/ {
${dynamicHeaders}
    proxy_pass http://127.0.0.1:4100;
  }
  location ~* "^/uploads/(?:public-design/[a-f0-9]{64}/[^/.]+|(?:[a-z0-9_-]+/)*[a-f0-9]{64})\\.[a-z0-9]+$" {
${immutableAssetHeaders}
    proxy_pass http://127.0.0.1:4100;
  }
  location /uploads/ {
${mutableMediaHeaders}
    proxy_pass http://127.0.0.1:4100;
  }
  location ^~ /_next/static/ {
${immutableAssetHeaders}
    proxy_pass http://127.0.0.1:${appPort};
  }
${publicOnlyLocations}  location / {
${documentHeaders}
    proxy_pass http://127.0.0.1:${appPort};
  }
}`;
}

// http-context include for a dedicated staging gateway. No credentials are inputs.
export function renderGateway({
  publicHost,
  adminHost,
  deploymentEnvironment = "staging",
  phase
} = {}) {
  validateHost(publicHost);
  validateHost(adminHost);
  if (publicHost === adminHost) throw new Error("Hosts must be distinct");
  if (!["challenge", "https"].includes(phase)) throw new Error("Invalid phase");
  const hsts = hstsPolicy(deploymentEnvironment);
  const blocks = [
    `# Generated staging gateway. Install /var/lib/taskedin/gateway/robots.txt with two lines:
# User-agent: *
# Disallow: /
# Each directive belongs inside nginx.conf's http context.
log_format taskedin_staging_safe escape=json '$time_iso8601 $remote_addr $request_method $uri $status $body_bytes_sent';`,
    renderGatewayObservability({ publicHost, adminHost }),
    `limit_req_zone $binary_remote_addr zone=taskedin_app_download:10m rate=100r/m;
limit_conn_zone $binary_remote_addr zone=taskedin_media_upload:10m;
map $limit_req_status $taskedin_retry_after {
  default "";
  REJECTED 60;
}`,
    `server {
  listen 80 default_server;
  listen [::]:80 default_server;
  server_name _;
${logging}
${httpHeaders}
  return 444;
}`,
    httpServer(publicHost, phase),
    httpServer(adminHost, phase)
  ];
  if (phase === "https")
    blocks.push(
      `server {
  listen 443 ssl http2 default_server;
  listen [::]:443 ssl http2 default_server;
  server_name _;
${logging}
${renderResponseHeaders({ hsts })}
  ssl_protocols TLSv1.2 TLSv1.3;
  ssl_reject_handshake on;
  return 444;
}`,
      httpsServer(publicHost, 3100, { adminHost, hsts, publicHost, publicSite: true }),
      httpsServer(adminHost, 3101, { adminHost, hsts, publicHost })
    );
  return `${blocks.join("\n\n")}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    if (![5, 6].includes(process.argv.length)) throw new Error("Invalid arguments");
    const [, , publicHost, adminHost, phase, deploymentEnvironment = "staging"] = process.argv;
    process.stdout.write(renderGateway({ publicHost, adminHost, deploymentEnvironment, phase }));
  } catch {
    process.stderr.write(
      "gateway config: FAILED (expected public-host admin-host challenge|https [staging|production])\n"
    );
    process.exitCode = 1;
  }
}
