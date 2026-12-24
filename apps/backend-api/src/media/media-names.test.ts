import { describe, expect, it, vi } from "vitest";
import { MediaController } from "./media.controller.js";
import { MediaService } from "./media.service.js";
import { toPublicMedia } from "../public/public-media.js";

describe("Media Library filename changes", () => {
  it("publishes the saved name in the editor, picker, listing and public projection only", async () => {
    const base = "/uploads/media/12345678-1234-1234-1234-123456789abc";
    const row = {
      id: "asset",
      mimeType: "image/webp",
      fileName: "Before.webp",
      publicUrl: base + ".webp",
      storageKey: base.slice("/uploads/".length) + ".webp"
    };
    const mediaFile = {
      findFirst: async () => row,
      findMany: async () => [row],
      count: async () => 1,
      update: vi.fn(async ({ data }: { data: { fileName: string } }) => {
        row.fileName = data.fileName;
        return row;
      })
    };
    const audit = { write: vi.fn() };
    const storage = { put: vi.fn(), delete: vi.fn() };
    const service = new MediaService({ mediaFile } as never, audit as never, storage as never);
    const http = new MediaController(service);
    expect((await http.get(row.id)).publicUrl).toBe(base + "/before.webp");
    const updated = await http.update(row.id, { fileName: "After edit.webp" });
    const after = base + "/after-edit.webp";
    expect(updated.publicUrl).toBe(after);
    expect((await http.options())[0]?.publicUrl).toBe(after);
    expect(
      (await http.list({ page: 1, pageSize: 20, sort: "updated-desc" })).items[0]?.publicUrl
    ).toBe(after);
    expect(toPublicMedia(row)?.url).toBe(after);
    expect(row.publicUrl).toBe(base + ".webp");
    const write = mediaFile.update.mock.calls[0]![0].data;
    for (const field of ["publicUrl", "storageKey", "metadata"])
      expect(write).not.toHaveProperty(field);
    expect(audit.write).toHaveBeenCalledOnce();
    expect(storage.put).not.toHaveBeenCalled();
    expect(storage.delete).not.toHaveBeenCalled();
  });
});
