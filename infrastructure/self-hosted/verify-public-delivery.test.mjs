import assert from "node:assert/strict";
import { createServer as createHttp1Server } from "node:http";
import { createServer as createHttp2Server } from "node:http2";
import test from "node:test";
import { verifyPublicDelivery } from "./verify-public-delivery.mjs";

const assetPath = "/_next/static/chunks/app-0123456789abcdef.js";
const uploadPath = `/uploads/public-design/${"a".repeat(64)}/logo-320w.webp`;

function documentHeaders(frameAncestors, { preview = false } = {}) {
  return {
    "cache-control": "no-store",
    "content-security-policy": `default-src 'self'; frame-ancestors ${frameAncestors}`,
    "content-type": "text/html; charset=utf-8",
    "strict-transport-security": "max-age=86400",
    "x-robots-tag": "noindex, nofollow, noarchive",
    ...(preview
      ? {}
      : {
          "cross-origin-opener-policy": "same-origin",
          "x-frame-options": "DENY"
        })
  };
}

function fixtureResponse(pathname, requestHeaders, origin, variant) {
  if (variant.redirectHome && pathname === "/") {
    return {
      body: "redirect body must not be printed",
      headers: { location: "https://elsewhere.example.invalid/?token=private" },
      status: 302
    };
  }

  if (pathname === "/") {
    const headers = {
      ...documentHeaders("'none'"),
      ...variant.homeHeaders
    };
    if (variant.reflectCredentials) {
      headers["x-debug-authorization"] = requestHeaders.authorization;
    }
    return {
      body: `<script src="${assetPath}?build=private-build-token"></script><img src="${uploadPath}?token=private-upload-token">private-body-marker`,
      headers,
      status: 200
    };
  }
  if (pathname === assetPath) {
    return {
      body: "asset-body-marker",
      headers: {
        "cache-control": "public, max-age=31536000, immutable",
        "content-type": "application/javascript",
        ...variant.assetHeaders
      },
      status: 200
    };
  }
  if (pathname === uploadPath) {
    return {
      body: "upload-body-marker",
      headers: {
        "cache-control": "public, max-age=31536000, immutable",
        "content-type": "image/webp"
      },
      status: 200
    };
  }
  if (pathname === "/robots.txt") {
    return {
      body: "User-agent: *\nDisallow: /\nrobots-body-marker",
      headers: {
        "cache-control": "no-store",
        "content-type": "text/plain",
        "x-robots-tag": "noindex, nofollow, noarchive"
      },
      status: 200
    };
  }
  if (pathname === "/admin-preview") {
    return {
      body: "preview-body-marker",
      headers: documentHeaders(origin, { preview: true }),
      status: 200
    };
  }
  return { body: "not found", headers: {}, status: 404 };
}

async function startFixture(t, { protocol = "h2", ...variant } = {}) {
  const requests = [];
  let origin;
  const respond = (method, rawPath, requestHeaders, send) => {
    const pathname = new URL(rawPath, origin).pathname;
    requests.push({ method, rawPath });
    send(fixtureResponse(pathname, requestHeaders, origin, variant));
  };
  const server =
    protocol === "h2"
      ? createHttp2Server().on("stream", (stream, headers) => {
          const method = headers[":method"];
          respond(method, headers[":path"], headers, ({ body, headers, status }) => {
            stream.respond({ ":status": status, ...headers });
            stream.end(method === "HEAD" ? undefined : body);
          });
        })
      : createHttp1Server((request, response) => {
          respond(request.method, request.url, request.headers, ({ body, headers, status }) => {
            response.writeHead(status, headers);
            response.end(request.method === "HEAD" ? undefined : body);
          });
        });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  origin = `http://127.0.0.1:${address.port}`;
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return { origin, requests };
}

function runProbe(fixture, writeLine = () => undefined) {
  return verifyPublicDelivery({
    env: {
      ADMIN_SITE_URL: fixture.origin,
      PUBLIC_SITE_URL: fixture.origin
    },
    timeoutMs: 1_500,
    writeLine
  });
}

test("verifies public delivery with GET/HEAD only and redacts bodies and queries", async (t) => {
  const fixture = await startFixture(t);
  const lines = [];

  const result = await runProbe(fixture, (line) => lines.push(line));

  assert.deepEqual(
    fixture.requests.map(({ method, rawPath }) => [method, rawPath]),
    [
      ["GET", "/"],
      ["HEAD", `${assetPath}?build=private-build-token`],
      ["HEAD", `${uploadPath}?token=private-upload-token`],
      ["GET", "/robots.txt"],
      ["GET", "/admin-preview"]
    ]
  );
  assert.equal(result.uploadChecked, true);
  assert.equal(lines.length, 5);
  assert.match(lines.join("\n"), /home .* h2c 200 .*cache-control=no-store/);
  assert.doesNotMatch(
    lines.join("\n"),
    /private-|\?build|\?token|authorization|cookie|asset-body|upload-body|robots-body|preview-body/i
  );
});

test("fails closed when the public edge is HTTP/1.1", async (t) => {
  const fixture = await startFixture(t, { protocol: "h1" });
  await assert.rejects(runProbe(fixture), /HTTP\/2 is required/);
});

test("fails closed when an immutable asset has the wrong cache policy", async (t) => {
  const fixture = await startFixture(t, {
    assetHeaders: { "cache-control": "no-store" }
  });
  await assert.rejects(runProbe(fixture), /static asset cache policy/i);
});

test("fails closed when staging documents omit noindex", async (t) => {
  const fixture = await startFixture(t, {
    homeHeaders: { "x-robots-tag": "index, follow" }
  });
  await assert.rejects(runProbe(fixture), /Home noindex policy/i);
});

test("fails closed when normal documents can be framed", async (t) => {
  const fixture = await startFixture(t, {
    homeHeaders: {
      "content-security-policy": "default-src 'self'; frame-ancestors *",
      "x-frame-options": "SAMEORIGIN"
    }
  });
  await assert.rejects(runProbe(fixture), /Home framing policy/i);
});

test("fails closed before following a redirect to another origin", async (t) => {
  const fixture = await startFixture(t, { redirectHome: true });
  await assert.rejects(runProbe(fixture), /cross-origin redirect/i);
  assert.equal(fixture.requests.length, 1);
});

test("fails closed when a synthetic credential canary is reflected", async (t) => {
  const fixture = await startFixture(t, { reflectCredentials: true });
  await assert.rejects(runProbe(fixture), /credential reflection/i);
});
