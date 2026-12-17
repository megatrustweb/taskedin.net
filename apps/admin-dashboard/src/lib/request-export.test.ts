import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminApiClient } from "./api-client";

describe("request CSV download", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  it("reads UTF-8 CSV directly and keeps the credentials and no-store policy", async () => {
    const csv = 'name,city\n"أحمد","القاهرة"';
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8" } })
      );
    vi.stubGlobal("fetch", fetcher);
    await expect(new AdminApiClient("/api/v1").exportSubmissionsCsv()).resolves.toBe(csv);
    expect(fetcher).toHaveBeenCalledWith(
      "/api/v1/forms/submissions/export.csv",
      expect.objectContaining({ cache: "no-store", credentials: "include" })
    );
  });
  it("rejects unexpected successful HTML instead of saving a misleading file", async () => {
    vi.stubGlobal(
      "fetch",
      async () => new Response("<html></html>", { headers: { "Content-Type": "text/html" } })
    );
    await expect(new AdminApiClient().exportSubmissionsCsv()).rejects.toThrow(
      "Unexpected export format"
    );
  });
  it("discards the previous account's pending download after a session change", async () => {
    let generation = 1;
    const client = new AdminApiClient("/api/v1", undefined, undefined, () => generation);
    vi.stubGlobal(
      "fetch",
      async () => new Response("id,name", { headers: { "Content-Type": "text/csv" } })
    );
    const pending = client.exportSubmissionsCsv();
    generation++;
    await expect(pending).rejects.toMatchObject({ status: 401 });
  });
  it("still reports JSON authorization errors", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ message: "Forbidden" }, { status: 403 }));
    await expect(new AdminApiClient().exportSubmissionsCsv()).rejects.toMatchObject({
      status: 403
    });
  });
});
