import { describe, expect, it, vi } from "vitest";
import {
  warmPublicContent,
  fetchPublicWarmupManifest,
  type PublicWarmupFetch
} from "./public-content-warmup";
describe("bounded public document warmup", () => {
  it("reads complete bodies, sends no browser identity, and limits concurrency to two", async () => {
    let active = 0,
      maximum = 0,
      completed = 0;
    const fetch = vi.fn<PublicWarmupFetch>(async () => {
      active++;
      maximum = Math.max(maximum, active);
      const body = new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("body"));
          setTimeout(() => {
            active--;
            completed++;
            controller.close();
          }, 10);
        }
      });
      return new Response(body);
    });
    const results = await Promise.all([
      warmPublicContent({
        origin: "http://localhost:3000",
        paths: ["/", "/en", "/pricing", "/en/pricing"],
        fetch
      }),
      warmPublicContent({
        origin: "http://localhost:3000",
        paths: ["/features", "/en/features"],
        fetch
      })
    ]);
    expect(results[0]).toMatchObject({ status: "warmed", succeeded: 4, failed: [] });
    expect(results[1]).toMatchObject({ status: "warmed", succeeded: 2, failed: [] });
    expect(maximum).toBe(2);
    expect(completed).toBe(6);
    for (const [, init] of fetch.mock.calls) {
      expect(init).toMatchObject({ credentials: "omit", redirect: "manual", cache: "no-store" });
      expect(JSON.stringify(init)).not.toMatch(/authorization|cookie/i);
    }
  });
  it("rejects unsafe inputs before any request and never crawls links", async () => {
    const fetch = vi.fn();
    for (const paths of [
      ["/api/v1/auth/session"],
      ["//host.test"],
      ["/x?q=private"],
      Array(13).fill("/")
    ]) {
      await expect(
        warmPublicContent({ origin: "http://localhost:3000", paths, fetch })
      ).rejects.toThrow();
    }
    expect(fetch).not.toHaveBeenCalled();
  });
  it("follows canonical same-origin redirects and refuses cross-origin or credential targets", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(null, { status: 307, headers: { location: "/en/pricing" } })
      )
      .mockResolvedValueOnce(new Response("ready"));
    expect(
      (await warmPublicContent({ origin: "http://localhost:3000", paths: ["/"], fetch })).status
    ).toBe("warmed");
    for (const location of [
      "http://other.test/x",
      "http://user:secret@localhost:3000/x",
      "/api/v1/public/bootstrap",
      "/x?q=secret"
    ]) {
      const unsafe = vi
        .fn()
        .mockResolvedValue(new Response(null, { status: 302, headers: { location } }));
      const result = await warmPublicContent({
        origin: "http://localhost:3000",
        paths: ["/"],
        fetch: unsafe
      });
      expect(result.failed).toEqual([{ path: "/", code: "UNSAFE_REDIRECT" }]);
      expect(unsafe).toHaveBeenCalledTimes(1);
    }
  });
  it("reports HTTP errors, body caps and network failure without retaining body or error text", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("missing", { status: 404 }))
      .mockResolvedValueOnce(new Response("oversized private body"))
      .mockRejectedValueOnce(new Error("authorization=private"));
    const result = await warmPublicContent({
      origin: "http://localhost:3000",
      paths: ["/", "/en", "/pricing"],
      maxBodyBytes: 4,
      fetch
    });
    expect(result.status).toBe("degraded");
    expect(result.failed.map((row) => row.code).sort()).toEqual([
      "BODY_LIMIT",
      "HTTP_404",
      "NETWORK"
    ]);
    expect(JSON.stringify(result)).not.toMatch(/private|authorization|oversized/);
  });
  it("aborts requests within configured total request and batch deadlines", async () => {
    const fetch = vi.fn<PublicWarmupFetch>(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal.addEventListener(
            "abort",
            () => reject(new DOMException("aborted", "AbortError")),
            { once: true }
          );
        })
    );
    const start = Date.now();
    const result = await warmPublicContent({
      origin: "http://localhost:3000",
      paths: ["/", "/en", "/pricing", "/en/pricing"],
      requestTimeoutMs: 20,
      deadlineMs: 30,
      fetch
    });
    expect(result.status).toBe("degraded");
    expect(Date.now() - start).toBeLessThan(300);
    expect(result.failed.every((row) => ["TIMEOUT", "DEADLINE"].includes(row.code))).toBe(true);
  });
  it("validates a bounded no-store internal manifest before using any paths", async () => {
    const valid = {
      version: 1,
      generatedAt: "2026-10-18T06:00:00.000Z",
      routes: [{ path: "/", language: "ar", purpose: "HOME", priority: 1 }]
    };
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(valid)))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ...valid, content: "unexpected" })));
    expect(await fetchPublicWarmupManifest("http://api.test/api/v1", fetch)).toEqual(valid);
    await expect(fetchPublicWarmupManifest("http://api.test/api/v1", fetch)).rejects.toThrow(
      "Invalid public warmup manifest"
    );
  });
});
