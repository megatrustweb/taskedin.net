import { afterEach, describe, expect, it, vi } from "vitest";

import { previewPage, readPreviewPage, type PreviewCache } from "./preview-page";

vi.mock("./preview-snapshot", () => ({
  parseSnapshot: () => ({ title: "Article", styles: new Set(), snapshot: {} })
}));

const headers = { "content-type": "text/html; charset=utf-8" };
const html = '<div class="site-shell"><main>التقارير</main>';
const signal = new AbortController().signal;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("preview document reads", () => {
  it("uses a single low-priority anonymous fetch, preserves Unicode and cancels unused data", async () => {
    const cancel = vi.fn();
    const bytes = new TextEncoder().encode(html + "<script>unused</script>");
    const body = new ReadableStream({
      start(controller) {
        const boundary = new TextEncoder().encode(html).length;
        controller.enqueue(bytes.slice(0, 31));
        controller.enqueue(bytes.slice(31, boundary - 3));
        controller.enqueue(bytes.slice(boundary - 3));
      },
      cancel
    });
    const fetch = vi.fn(async () => new Response(body, { headers }));
    vi.stubGlobal("fetch", fetch);
    await expect(readPreviewPage("/reports", signal)).resolves.toBe(html);
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      "/reports",
      expect.objectContaining({
        cache: "no-store",
        credentials: "omit",
        mode: "same-origin",
        priority: "low",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal
      })
    );
    expect(cancel).toHaveBeenCalledOnce();
  });

  it.each([
    ["not found", new Response(html, { headers, status: 404 })],
    ["unexpected type", new Response(html)],
    ["missing shell", new Response("<main></main>", { headers })],
    ["oversized", new Response("a".repeat(2 * 1024 * 1024) + html, { headers })]
  ])("does not preview an %s response", async (_, response) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => response)
    );
    await expect(readPreviewPage("/reports", signal)).rejects.toThrow();
  });

  it("retains three small snapshots per visit and evicts expired entries", async () => {
    vi.useFakeTimers();
    const fetch = vi.fn(async () => new Response(html, { headers }));
    vi.stubGlobal("fetch", fetch);
    const cache: PreviewCache = new Map();
    for (const path of ["/a", "/b", "/c", "/c"]) await previewPage(path, signal, cache);
    expect(fetch).toHaveBeenCalledTimes(3);
    await previewPage("/d", signal, cache);
    expect(Array.from(cache.keys())).toEqual(["/b", "/c", "/d"]);
    vi.advanceTimersByTime(60_000);
    await previewPage("/d", signal, cache);
    expect(fetch).toHaveBeenCalledTimes(5);
  });

  it("does not retain large or cancelled responses", async () => {
    const cache: PreviewCache = new Map();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("x".repeat(300_000) + html, { headers }))
    );
    await previewPage("/large", signal, cache);
    await expect(previewPage("/aborted", AbortSignal.abort(), cache)).rejects.toThrow();
    expect(cache.size).toBe(0);
  });
});
