import { request } from "node:https";
import type { OdooCredentials } from "@taskedin/shared-types-validation";
import { publicAddress, resolveChecked } from "./public-address.ts";

// An operator-supplied name never gets a second DNS lookup between validation and TLS.
export function odooTransport(config: OdooCredentials): typeof fetch {
  if (!config.adminOrigin) return fetch;
  return async (input, init) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    if (
      url.origin !== config.origin ||
      url.protocol !== "https:" ||
      url.port ||
      !url.pathname.startsWith("/mega/v1/") ||
      !["GET", "POST"].includes(req.method) ||
      req.redirect !== "error"
    )
      throw new Error("Invalid provider request");
    req.signal.throwIfAborted();
    const address = await resolveChecked(url.hostname, publicAddress);
    const body = req.body ? Buffer.from(await req.arrayBuffer()) : undefined;
    req.signal.throwIfAborted();
    const headers: Record<string, string> = { host: url.hostname };
    req.headers.forEach((v, k) => {
      if (["authorization", "content-type", "x-odoo-database", "accept"].includes(k))
        headers[k] = v;
    });
    return new Promise<Response>((resolve, reject) => {
      const connection = request(
        {
          hostname: address,
          servername: url.hostname,
          port: 443,
          agent: false,
          rejectUnauthorized: true,
          path: url.pathname + url.search,
          method: req.method,
          headers,
          signal: req.signal
        },
        (res) => {
          const chunks: Buffer[] = [];
          let bytes = 0;
          res.on("error", reject);
          res.on("data", (chunk: Buffer) => {
            bytes += chunk.length;
            if (bytes > 512 * 1024) res.destroy(new Error("Response too large"));
            else chunks.push(chunk);
          });
          res.on("end", () => {
            const status = res.statusCode ?? 0;
            if (!res.complete || status < 200 || status > 599 || (status >= 300 && status < 400)) {
              reject(new Error("Invalid provider response"));
              return;
            }
            const responseHeaders = new Headers();
            for (const key of ["content-type", "retry-after"] as const) {
              const value = res.headers[key];
              if (value) responseHeaders.set(key, value);
            }
            resolve(
              new Response([204, 205].includes(status) ? null : Buffer.concat(chunks), {
                status,
                headers: responseHeaders
              })
            );
          });
        }
      );
      connection.on("error", reject);
      connection.end(body);
    });
  };
}
