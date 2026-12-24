export interface OdooTokenPair {
  accessToken: string;
  refreshToken: string;
}

// One store per environment, origin, database and service identity. Durable implementations
// must fence writers, recheck the version under lock, and commit the pair before returning.
// If rotation may have consumed a token, quarantine that version instead of replaying it.
export interface OdooTokenStore {
  read(signal: AbortSignal): Promise<{ accessToken: string; version: string }>;
  rotateIfCurrent(
    version: string,
    renew: (refreshToken: string) => Promise<OdooTokenPair>,
    signal: AbortSignal
  ): Promise<void>;
}

// The local key is simulator metadata. No idempotency header is approved by the provider.
export type OdooTransport = (request: Request, context: { localKey?: string }) => Promise<Response>;

export interface OdooConnection {
  readonly trustedOrigin: string;
  readonly database: string;
  readonly tokens: OdooTokenStore;
  readonly transport: OdooTransport;
}

export const createPath = "/mega/v1/leads_create";
export const refreshPath = "/mega/v1/auth/refresh";
export const readPath = "/mega/v1/leads_read";
export const pageSize = 20;
export const maxPages = 10;
const maxResponseBytes = 64 * 1024;
const maxPageBytes = 512 * 1024;
const maxRequestBytes = 128 * 1024;

export function encodeBody(data: object) {
  const body = JSON.stringify(data);
  return new TextEncoder().encode(body).byteLength <= maxRequestBytes ? body : undefined;
}

function trustedEndpoint(origin: string) {
  try {
    const url = new URL(origin);
    return (
      url.origin === origin &&
      url.protocol === "https:" &&
      !url.port &&
      url.hostname.length <= 253 &&
      /^(?:[a-z0-9][a-z0-9-]{0,62}\.)+[a-z]{2,63}$/.test(url.hostname) &&
      !/\.(localhost|local|internal)$/.test(url.hostname)
    );
  } catch {
    return false;
  }
}

function discard(response: Response) {
  void response.body?.cancel().catch(() => undefined);
}

async function readJson(
  response: Response,
  signal: AbortSignal,
  maxBytes: number
): Promise<unknown> {
  if (
    response.redirected ||
    !response.body ||
    Number(response.headers.get("content-length")) > maxBytes ||
    !/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type") ?? "")
  ) {
    discard(response);
    throw new Error("Invalid response");
  }
  const reader = response.body.getReader();
  const cancel = () => {
    void reader.cancel().catch(() => undefined);
  };
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  let bytes = 0;
  signal.addEventListener("abort", cancel, { once: true });
  try {
    while (true) {
      signal.throwIfAborted();
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) throw new Error("Response exceeds limit");
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch {
    cancel();
    throw new Error("Invalid response");
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}

export function createRequester({ trustedOrigin, database, transport }: OdooConnection) {
  if (
    !trustedEndpoint(trustedOrigin) ||
    typeof database !== "string" ||
    !/^[A-Za-z0-9_.-]{1,128}$/.test(database) ||
    typeof transport !== "function"
  )
    throw new Error("Invalid Odoo configuration");
  return async function send(
    signal: AbortSignal,
    operation:
      | { path: typeof createPath; accessToken: string; body: string; localKey: string }
      | { path: typeof readPath; accessToken: string; page: number }
      | { path: typeof refreshPath; refreshToken: string }
  ) {
    signal.throwIfAborted();
    const headers = new Headers({
      Accept: "application/json",
      "X-Odoo-Database": database
    });
    const create = operation.path === createPath;
    const read = operation.path === readPath;
    const url = new URL(operation.path, trustedOrigin);
    if (operation.path !== refreshPath)
      headers.set("Authorization", "Bearer " + operation.accessToken);
    let body: string | undefined;
    if (read) {
      if (!Number.isSafeInteger(operation.page) || operation.page < 1 || operation.page > maxPages)
        throw new Error("Invalid page");
      url.searchParams.set("page", String(operation.page));
      url.searchParams.set("page_size", String(pageSize));
    } else {
      headers.set("Content-Type", "application/json");
      body = create
        ? operation.body
        : encodeBody({ database, refresh_token: operation.refreshToken });
      if (!body) throw new Error("Request exceeds limit");
    }
    const request = new Request(url, {
      method: read ? "GET" : "POST",
      headers,
      body,
      signal,
      redirect: "error",
      credentials: "omit",
      cache: "no-store"
    });
    const response = await transport(request, create ? { localKey: operation.localKey } : {});
    if (response.redirected || signal.aborted || (response.url && response.url !== request.url)) {
      discard(response);
      throw new Error("Invalid response");
    }
    const status = response.status;
    if (status === (create ? 201 : 200)) {
      return {
        status,
        json: await readJson(response, signal, read ? maxPageBytes : maxResponseBytes)
      };
    }
    discard(response);
    return { status, retryAfter: response.headers.get("retry-after") };
  };
}
