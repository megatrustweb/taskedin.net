import assert from "node:assert/strict";
import { createServer, request } from "node:http";
import { spawnSync } from "node:child_process";
import { fileURLToPath, URL } from "node:url";
import test from "node:test";
import { startLocalGateways } from "./local-gateway.mjs";

async function upstream(t, name, handler) {
  const server = createServer(
    handler ??
      ((req, res) => {
        let body = "";
        req.on("data", (chunk) => {
          body += chunk;
        });
        req.on("end", () => {
          res.setHeader("Set-Cookie", ["one=1; HttpOnly; Path=/api/v1", "two=2; SameSite=Strict"]);
          res.end(
            JSON.stringify({ name, path: req.url, method: req.method, headers: req.headers, body })
          );
        });
      })
  );
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      })
  );
  return server.address().port;
}

async function fixture(t, extra = {}) {
  const publicUpstreamPort = await upstream(t, "public");
  const adminUpstreamPort = await upstream(t, "admin");
  const apiPort = await upstream(t, "api");
  const gateways = await startLocalGateways({
    publicPort: 0,
    adminPort: 0,
    publicUpstreamPort,
    adminUpstreamPort,
    apiPort,
    ...extra
  });
  t.after(() => gateways.close());
  return gateways;
}

function fetchThrough(server, path, headers = {}, body = "") {
  return new Promise((resolve, reject) => {
    const req = request(
      {
        host: "127.0.0.1",
        port: server.address().port,
        path,
        headers,
        method: body ? "POST" : "GET"
      },
      (res) => {
        let content = "";
        res.on("data", (chunk) => {
          content += chunk;
        });
        res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, content }));
        res.on("error", reject);
      }
    );
    req.on("error", reject);
    req.end(body);
  });
}

test("real HTTP routes exact API, descendants and media on both loopback applications", async (t) => {
  const { publicServer, adminServer } = await fixture(t);
  for (const [server, app] of [
    [publicServer, "public"],
    [adminServer, "admin"]
  ]) {
    assert.equal(server.address().address, "127.0.0.1");
    for (const [path, name] of [
      ["/", app],
      ["/admin-preview?token=test-only", app],
      ["/ar/about?x=1&x=2", app],
      ["/api/v1", "api"],
      ["/api/v1?x=%2F", "api"],
      ["/api/v1/auth/session", "api"],
      ["/uploads/file%20name.png?v=2", "api"],
      ["/api/v10", app],
      ["/api/v1-other", app]
    ]) {
      const response = await fetchThrough(server, path);
      assert.equal(response.status, 200);
      assert.equal(JSON.parse(response.content).name, name, path);
      assert.equal(JSON.parse(response.content).path, path);
    }
  }
});

test("forwards request bodies and cookies but strips auth and spoofed forwarding/hop headers", async (t) => {
  const { adminServer } = await fixture(t);
  const response = await fetchThrough(
    adminServer,
    "/api/v1/auth/login?fixture=1",
    {
      host: `localhost:${adminServer.address().port}`,
      cookie: "taskedin_admin_session=test-only",
      authorization: "Basic test-only",
      forwarded: "for=198.51.100.10;proto=https",
      "x-real-ip": "198.51.100.10",
      "x-forwarded-for": "198.51.100.10",
      "x-forwarded-proto": "https",
      "x-forwarded-host": "attacker.invalid",
      "x-forwarded-port": "443",
      "x-forwarded-prefix": "/malicious",
      connection: "x-remove",
      "x-remove": "bad"
    },
    "sample-body"
  );
  assert.equal(response.status, 200);
  const observed = JSON.parse(response.content);
  assert.equal(observed.method, "POST");
  assert.equal(observed.body, "sample-body");
  assert.equal(observed.headers.cookie, "taskedin_admin_session=test-only");
  assert.equal(observed.headers.host, `localhost:${adminServer.address().port}`);
  assert.equal(observed.headers["x-forwarded-host"], observed.headers.host);
  assert.equal(observed.headers["x-forwarded-for"], "127.0.0.1");
  assert.equal(observed.headers["x-real-ip"], "127.0.0.1");
  assert.equal(observed.headers["x-forwarded-proto"], "http");
  assert.equal(observed.headers["x-forwarded-port"], String(adminServer.address().port));
  for (const key of ["authorization", "forwarded", "x-forwarded-prefix", "x-remove"])
    assert.equal(observed.headers[key], undefined);
  assert.deepEqual(response.headers["set-cookie"], [
    "one=1; HttpOnly; Path=/api/v1",
    "two=2; SameSite=Strict"
  ]);
});

test("rejects hostile authority and absolute request targets before reaching an upstream", async (t) => {
  let calls = 0;
  const port = await upstream(t, "never", (_req, res) => {
    calls++;
    res.end("wrong");
  });
  const { publicServer } = await fixture(t, { publicUpstreamPort: port, apiPort: port });
  for (const host of [
    "evil.invalid",
    "127.0.0.1:1",
    "localhost",
    "127.0.0.1.evil.invalid",
    "user@localhost"
  ]) {
    assert.equal((await fetchThrough(publicServer, "/api/v1", { host })).status, 400);
  }
  for (const path of ["http://evil.invalid/api/v1", "//evil.invalid/api/v1", "*"]) {
    assert.equal((await fetchThrough(publicServer, path)).status, 400);
  }
  assert.equal(
    (
      await fetchThrough(publicServer, "/api/v1", [
        "Host",
        `127.0.0.1:${publicServer.address().port}`,
        "Host",
        "evil.invalid"
      ])
    ).status,
    400
  );
  assert.equal(calls, 0);
});

test("upstream failures and deadlines return safe 502 without leaking request details", async (t) => {
  const failurePort = await upstream(t, "failed", (req) => req.socket.destroy());
  const slowPort = await upstream(t, "slow", () => {});
  for (const apiPort of [failurePort, slowPort]) {
    const { publicServer } = await fixture(t, { apiPort, timeoutMs: 80 });
    const response = await fetchThrough(publicServer, "/api/v1?resetToken=private-fixture");
    assert.equal(response.status, 502);
    assert.equal(response.content, "Bad Gateway\n");
    assert.equal(response.headers["cache-control"], "no-store");
    assert.doesNotMatch(response.content, /private-fixture|127\.0\.0\.1|ECONN|Error/);
  }
});

test("rejects nonnumeric or out-of-range configuration before binding", async () => {
  for (const field of [
    "publicPort",
    "adminPort",
    "publicUpstreamPort",
    "adminUpstreamPort",
    "apiPort"
  ]) {
    for (const value of [-1, 65536, 1.5, "4100", "http://remote.invalid"]) {
      await assert.rejects(startLocalGateways({ [field]: value }), /Invalid/);
    }
  }
  await assert.rejects(startLocalGateways({ apiPort: 0 }), /Invalid/);
  await assert.rejects(startLocalGateways({ timeoutMs: 0 }), /Invalid/);
});

test("shutdown closes both listeners and CLI direct execution rejects arguments", async (t) => {
  const gateways = await fixture(t);
  await gateways.close();
  assert.equal(gateways.publicServer.listening, false);
  assert.equal(gateways.adminServer.listening, false);
  const path = fileURLToPath(new URL("local-gateway.mjs", import.meta.url));
  const result = spawnSync(process.execPath, [path, "unexpected-private-value"], {
    encoding: "utf8",
    timeout: 5000
  });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.equal(result.stderr, "local gateway: FAILED\n");
});
