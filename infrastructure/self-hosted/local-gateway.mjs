// Local browser validation ONLY. This HTTP helper is not the deployed HTTPS/auth gate.
import { createServer, request } from "node:http";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

function endToEndHeaders(headers) {
  const result = { ...headers };
  const nominated = String(headers.connection ?? "")
    .toLowerCase()
    .split(",")
    .map((s) => s.trim());
  for (const name of [
    ...nominated,
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailer",
    "transfer-encoding",
    "upgrade"
  ])
    delete result[name];
  return result;
}

function safeResponse(res, status) {
  if (res.destroyed || res.writableEnded) return;
  if (res.headersSent) {
    res.destroy();
    return;
  }
  res.writeHead(status, { "content-type": "text/plain", "cache-control": "no-store" });
  res.end(status === 400 ? "Bad Request\n" : "Bad Gateway\n");
}

function createGateway(appPort, apiPort, timeoutMs) {
  const server = createServer((req, res) => {
    const port = server.address().port;
    const host = req.headers.host;
    if (
      req.headersDistinct.host?.length !== 1 ||
      ![`127.0.0.1:${port}`, `localhost:${port}`].includes(host) ||
      !req.url.startsWith("/") ||
      req.url.startsWith("//") ||
      req.url.includes("\\")
    ) {
      safeResponse(res, 400);
      return;
    }
    const pathname = req.url.split("?", 1)[0];
    const toApi =
      pathname === "/api/v1" || pathname.startsWith("/api/v1/") || pathname.startsWith("/uploads/");
    const headers = endToEndHeaders(req.headers);
    for (const name of Object.keys(headers)) {
      if (
        name === "authorization" ||
        name === "forwarded" ||
        name === "x-real-ip" ||
        name.startsWith("x-forwarded-")
      )
        delete headers[name];
    }
    Object.assign(headers, {
      host,
      "x-forwarded-host": host,
      "x-forwarded-for": req.socket.remoteAddress,
      "x-real-ip": req.socket.remoteAddress,
      "x-forwarded-proto": "http",
      "x-forwarded-port": String(port)
    });
    const upstream = request({
      hostname: "127.0.0.1",
      port: toApi ? apiPort : appPort,
      method: req.method,
      path: req.url,
      headers,
      agent: false
    });
    const fail = () => {
      safeResponse(res, 502);
      upstream.destroy();
    };
    const deadline = setTimeout(fail, timeoutMs);
    const cleanup = () => {
      clearTimeout(deadline);
      upstream.destroy();
    };
    res.once("close", cleanup);
    req.once("aborted", cleanup);
    req.once("error", fail);
    upstream.once("error", fail);
    upstream.once("response", (incoming) => {
      incoming.once("error", fail);
      if (res.destroyed || res.writableEnded) {
        incoming.destroy();
        return;
      }
      res.writeHead(incoming.statusCode, endToEndHeaders(incoming.headers));
      incoming.pipe(res);
    });
    req.pipe(upstream);
  });
  server.requestTimeout = timeoutMs;
  server.headersTimeout = Math.min(timeoutMs, 15000);
  server.keepAliveTimeout = 5000;
  server.setTimeout(timeoutMs, (socket) => socket.destroy());
  return server;
}

function listen(server, port) {
  return new Promise((resolveListen, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      server.removeListener("error", reject);
      resolveListen();
    });
  });
}

function close(server) {
  return new Promise((resolveClose) => {
    const deadline = setTimeout(() => server.closeAllConnections(), 1000);
    server.close(() => {
      clearTimeout(deadline);
      resolveClose();
    });
  });
}

export async function startLocalGateways({
  publicPort = 8100,
  adminPort = 8101,
  publicUpstreamPort = 3100,
  adminUpstreamPort = 3101,
  apiPort = 4100,
  timeoutMs = 120000
} = {}) {
  for (const [value, minimum] of [
    [publicPort, 0],
    [adminPort, 0],
    [publicUpstreamPort, 1],
    [adminUpstreamPort, 1],
    [apiPort, 1]
  ]) {
    if (!Number.isInteger(value) || value < minimum || value > 65535)
      throw new Error("Invalid loopback port");
  }
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 120000)
    throw new Error("Invalid timeout");
  const publicServer = createGateway(publicUpstreamPort, apiPort, timeoutMs);
  const adminServer = createGateway(adminUpstreamPort, apiPort, timeoutMs);
  const closeBoth = () => Promise.all([close(publicServer), close(adminServer)]);
  try {
    await listen(publicServer, publicPort);
    await listen(adminServer, adminPort);
  } catch {
    await closeBoth();
    throw new Error("Local gateway could not bind");
  }
  return { publicServer, adminServer, close: closeBoth };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    if (process.argv.length !== 2) throw new Error("Invalid arguments");
    const gateways = await startLocalGateways();
    const shutdown = () => {
      process.removeListener("SIGINT", shutdown);
      process.removeListener("SIGTERM", shutdown);
      void gateways.close();
    };
    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
    process.stdout.write(
      "Local validation gateway: http://127.0.0.1:8100 and http://127.0.0.1:8101\n"
    );
  } catch {
    process.stderr.write("local gateway: FAILED\n");
    process.exitCode = 1;
  }
}
