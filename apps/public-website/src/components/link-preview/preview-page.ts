import { parseSnapshot, type PreviewSnapshot } from "./preview-snapshot";

const byteLimit = 2 * 1024 * 1024;

export type PreviewCache = Map<string, { expires: number; page: PreviewSnapshot }>;

export async function previewPage(path: string, signal: AbortSignal, cache: PreviewCache) {
  const cached = cache.get(path);
  if (cached && cached.expires > Date.now()) return cached.page;
  cache.delete(path);
  const markup = await readPreviewPage(path, signal);
  signal.throwIfAborted();
  const page = parseSnapshot(markup);
  // Keep a few small inert snapshots within this page visit. Never store raw responses.
  if (markup.length <= 256 * 1024) {
    const oldest = cache.keys().next().value;
    if (cache.size >= 3 && oldest) cache.delete(oldest);
    cache.set(path, { expires: Date.now() + 60_000, page });
  }
  return page;
}

export async function readPreviewPage(path: string, signal: AbortSignal) {
  const response = await fetch(path, {
    signal,
    cache: "no-store",
    credentials: "omit",
    headers: { Accept: "text/html" },
    mode: "same-origin",
    redirect: "error",
    referrerPolicy: "no-referrer",
    priority: "low"
  });
  if (
    !response.ok ||
    response.redirected ||
    !response.body ||
    !/^text\/html(?:;|$)/i.test(response.headers.get("content-type") ?? "")
  ) {
    await response.body?.cancel();
    throw new Error("Preview unavailable");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let markup = "";
  try {
    while (bytes < byteLimit) {
      const { done, value } = await reader.read();
      if (done) break;
      const previous = markup.length;
      const chunk = value.subarray(0, byteLimit - bytes);
      markup += decoder.decode(chunk, { stream: true });
      bytes += chunk.byteLength;
      // Skip the rest of the document and its serialized React payload.
      const end = markup.indexOf("</main>", Math.max(previous - 6, 0));
      if (end !== -1 && markup.includes('class="site-shell"')) return markup.slice(0, end + 7);
    }
    throw new Error("Incomplete preview");
  } finally {
    await reader.cancel();
  }
}
