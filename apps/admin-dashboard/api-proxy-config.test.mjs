import assert from "node:assert/strict";
import test from "node:test";

import { createApiProxyRewrites } from "./api-proxy-config.mjs";
import nextConfig from "./next.config.mjs";

test("redirects old request and Odoo screens to the corresponding merged controls", async () => {
  const redirects = await nextConfig.redirects();
  for (const [source, destination] of Object.entries({
    "/forms/export": "/forms/requests?export=csv",
    "/odoo": "/forms/odoo",
    "/odoo/logs": "/forms/odoo",
    "/odoo/failed-queue": "/forms/odoo?status=FAILED",
    "/odoo/field-mapping": "/forms/odoo/settings",
    "/odoo/settings": "/forms/odoo/settings"
  })) {
    assert.deepEqual(
      redirects.find((route) => route.source === source),
      {
        source,
        destination,
        permanent: false
      }
    );
  }
});

test("returns no rewrite when the local proxy target is not configured", () => {
  assert.deepEqual(createApiProxyRewrites(undefined), []);
  assert.deepEqual(createApiProxyRewrites(""), []);
});

test("creates the exact same-origin API rewrite for an HTTPS Core origin", () => {
  assert.deepEqual(createApiProxyRewrites("https://taskedin-core.example.com"), [
    {
      source: "/api/v1/:path*",
      destination: "https://taskedin-core.example.com/api/v1/:path*"
    }
  ]);
});

test("creates same-origin API and media rewrites for local browser access", () => {
  assert.deepEqual(
    createApiProxyRewrites(
      "http://127.0.0.1:4000/internal?ignored=1",
      "http://127.0.0.1:9000/taskedin-dev/"
    ),
    [
      {
        source: "/api/v1/:path*",
        destination: "http://127.0.0.1:4000/api/v1/:path*"
      },
      {
        source:
          "/uploads/public-design/:key([a-f0-9]{64})/:label([a-z0-9%-]{1,1200}).:ext([a-z0-9]{1,10})",
        destination: "http://127.0.0.1:9000/taskedin-dev/public-design/:key.:ext"
      },
      {
        source:
          "/uploads/media/:key([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})/:label([a-z0-9%-]{1,1200}).:ext([a-z0-9]{1,10})",
        destination: "http://127.0.0.1:9000/taskedin-dev/media/:key.:ext"
      },
      {
        source: "/uploads/:path*",
        destination: "http://127.0.0.1:9000/taskedin-dev/:path*"
      }
    ]
  );
});

test("discards paths, query strings, and fragments supplied in the target", () => {
  assert.deepEqual(
    createApiProxyRewrites("https://taskedin-core.example.com/internal?source=admin#proxy"),
    [
      {
        source: "/api/v1/:path*",
        destination: "https://taskedin-core.example.com/api/v1/:path*"
      }
    ]
  );
});

for (const target of ["not-a-url", "ftp://taskedin-core.example.com"]) {
  test(`rejects an invalid or non-HTTP target: ${target}`, () => {
    assert.throws(() => createApiProxyRewrites(target), /HTTP or HTTPS/i);
  });
}
