import { NextResponse, type NextRequest } from "next/server";
import { originalUploadPath } from "@taskedin/shared-types-validation/public-url-sanitizers";

const imagePath = /^\/uploads\/(public-design\/[a-f0-9]{64}\.(png|jpe?g|webp|avif|svg))$/u;
const maximumImageBytes = 25 * 1024 * 1024;

function localBucket() {
  const { APP_ENV, MEDIA_PROXY_TARGET, S3_ENDPOINT, S3_BUCKET } = process.env;
  if (APP_ENV !== "local" && APP_ENV !== "development") return null;
  if (!MEDIA_PROXY_TARGET || !S3_ENDPOINT || !S3_BUCKET) return null;
  if (!URL.canParse(S3_ENDPOINT)) return null;
  const endpoint = new URL(S3_ENDPOINT);
  if (
    endpoint.href !== endpoint.origin + "/" ||
    !["http:", "https:"].includes(endpoint.protocol) ||
    !["localhost", "127.0.0.1", "[::1]", "minio"].includes(endpoint.hostname) ||
    !/^[a-z0-9][a-z0-9.-]*$/u.test(S3_BUCKET)
  )
    return null;
  const bucket = endpoint.origin + "/" + S3_BUCKET;
  return MEDIA_PROXY_TARGET.replace(/\/+$/u, "") === bucket ? bucket : null;
}

function failure(status: number) {
  return new NextResponse(null, { status, headers: { "Cache-Control": "no-store" } });
}

function copyHeaders(source: Headers, names: string[]) {
  const headers = new Headers();
  for (const name of names) {
    const value = source.get(name);
    if (value) headers.set(name, value);
  }
  return headers;
}

function artworkHeaders(request: NextRequest, response: Response) {
  const headers = copyHeaders(response.headers, ["content-type", "etag", "last-modified"]);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Cross-Origin-Resource-Policy", "cross-origin");
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  headers.set("Vary", "Origin");
  const origin = request.headers.get("origin");
  if (origin && process.env.CORS_ORIGINS?.split(",").some((entry) => entry.trim() === origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }
  return headers;
}

// External Next rewrites discard headers() rules. Stream only local, content-addressed
// artwork here. Ordinary uploads and the API-backed gateway keep their existing paths.
export async function publicDesignProxy(request: NextRequest) {
  const match = imagePath.exec(originalUploadPath(request.nextUrl.pathname));
  const bucket = localBucket();
  if (
    !bucket ||
    !match ||
    request.nextUrl.search ||
    request.headers.has("range") ||
    (request.method !== "GET" && request.method !== "HEAD")
  )
    return NextResponse.next();

  const [, key, extension] = match;
  const format = extension === "jpg" ? "jpeg" : extension === "svg" ? "svg+xml" : extension;
  try {
    const headers = copyHeaders(request.headers, ["if-modified-since", "if-none-match"]);
    headers.set("accept-encoding", "identity");
    const response = await fetch(bucket + "/" + key, {
      method: request.method,
      headers,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(10_000)])
    });
    const size = Number(response.headers.get("content-length"));
    if (
      response.status !== 304 &&
      (response.status !== 200 ||
        response.headers.get("content-type")?.split(";")[0] !== "image/" + format ||
        response.headers.has("content-encoding") ||
        !Number.isSafeInteger(size) ||
        size < 1 ||
        size > maximumImageBytes)
    ) {
      await response.body?.cancel();
      return failure(response.status === 404 ? 404 : 502);
    }
    return new NextResponse(response.body, {
      status: response.status,
      headers: artworkHeaders(request, response)
    });
  } catch {
    return failure(502);
  }
}
