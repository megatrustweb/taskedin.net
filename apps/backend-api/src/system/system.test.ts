import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BadRequestException } from "@nestjs/common";
import { operationEvent } from "./operation-monitor.js";
import { operationalLogs, siteProbe } from "./operations.js";
import { backupStatus } from "./backup-status.js";
import { checkUpload, uploadRules } from "./upload-policy.js";
import { validateExtraContent } from "../media/media-verification.js";

afterEach(() => vi.unstubAllGlobals());
describe("System reporting boundaries", () => {
  it("only records route templates and drops routine fast reads", () => {
    expect(operationEvent("/api/v1/pages/:id", "GET", 200, 2)).toBeNull();
    expect(operationEvent("/api/v1/pages/:id", "GET", 200, 2000)?.severity).toBe("WARNING");
    expect(operationEvent("/api/v1/pages/:id", "PATCH", 200, 5)).toMatchObject({
      operation: "PATCH /pages/:id",
      service: "pages"
    });
    expect(operationEvent("/api/v1/auth?secret=query", "POST", 500, 1)).toMatchObject({
      operation: "POST /unmatched",
      severity: "ERROR"
    });
  });
  it("keeps status checks on fixed origins and refuses redirects", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: false, status: 302 });
    vi.stubGlobal("fetch", fetcher);
    expect(await siteProbe("admin", false)).toBe("unavailable");
    expect(fetcher).toHaveBeenCalledWith(
      "http://127.0.0.1:3001/login",
      expect.objectContaining({ redirect: "manual", method: "HEAD" })
    );
  });
  it.each([
    { size: "300" },
    { sort: "id" },
    { severity: "raw" },
    { from: "invalid" },
    { fields: "secrets" }
  ])("rejects unsupported log queries %o", async (query) => {
    await expect(operationalLogs({} as never, query)).rejects.toBeInstanceOf(BadRequestException);
  });
  it("distinguishes missing, stale, failed and independently verified backup evidence", async () => {
    const folder = await mkdtemp(join(tmpdir(), "system-receipt-"));
    const path = join(folder, "receipt.json");
    const at = new Date().toISOString();
    const receipt = {
      checkedAt: at,
      restoredAt: null,
      retention: 7,
      scheduleUtc: "03:00",
      items: [{ at, database: 100, media: 120, complete: true, verified: true }]
    };
    try {
      expect((await backupStatus("")).state).toBe("unconfigured");
      for (const [verified, state] of [
        [true, "verified"],
        [null, "recorded"],
        [false, "corrupt"]
      ] as const) {
        await writeFile(
          path,
          JSON.stringify({ ...receipt, items: [{ ...receipt.items[0], verified }] })
        );
        expect((await backupStatus(path)).state).toBe(state);
      }
      await writeFile(
        path,
        JSON.stringify({ ...receipt, checkedAt: "2020-01-01T00:00:00Z", items: [] })
      );
      expect((await backupStatus(path)).state).toBe("stale");
      await writeFile(path, JSON.stringify({ ...receipt, sensitive: "forbidden" }));
      expect(await backupStatus(path)).toEqual({ state: "unavailable" });
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });
});
describe("Effective upload rules", () => {
  const limit = { enabled: true, mb: 3 };
  const input = {
    svg: limit,
    documents: limit,
    images: { ...limit, blocked: [".gif"] },
    videos: limit,
    optimization: { format: "original", quality: 80, maxSide: 1000 }
  };
  it("enforces server ceilings, per-format restrictions and separate SVG handling", () => {
    const rules = uploadRules.parse(input);
    expect(() => checkUpload(rules, "image/gif", 50)).toThrow();
    expect(() => checkUpload(rules, "image/png", 1024)).not.toThrow();
    expect(() => checkUpload(rules, "video/mp4", 4 * 1024 * 1024)).toThrow();
    expect(uploadRules.safeParse({ ...input, svg: { ...limit, mb: 6 } }).success).toBe(false);
    expect(
      uploadRules.safeParse({ ...input, images: { ...limit, blocked: [".exe"] } }).success
    ).toBe(false);
    expect(uploadRules.safeParse({ ...input, svg: { ...limit, blocked: [".svg"] } }).success).toBe(
      false
    );
  });
  it.each([".avi", ".mp4", ".xlsx", ".doc", ".tiff", ".txt", ".webm"])(
    "rejects mismatched data for %s",
    (ext) => {
      expect(() => validateExtraContent(ext, Buffer.from("<html>wrong content"))).toThrow();
    }
  );
  it("accepts expected signatures without loading a full media object", () => {
    expect(() => validateExtraContent(".mp4", Buffer.from("0000ftypisom"))).not.toThrow();
    expect(() =>
      validateExtraContent(".webm", Buffer.from("1a45dfa3007765626d", "hex"))
    ).not.toThrow();
  });
});
