import { describe, expect, it } from "vitest";
import { namedUploadUrl, originalUploadPath } from "./public-url-sanitizers.ts";

const base = "/uploads/media/12345678-1234-1234-1234-123456789abc";
const file = base + ".pdf";

describe("managed media delivery names", () => {
  it("keeps old and new names usable and the object type authoritative", () => {
    const old = namedUploadUrl("http://localhost:4100" + file, "My Handbook.pdf");
    const renamed = namedUploadUrl(file, " دليلُ الفريق ٢٠٢٦.exe ");
    expect(old).toBe(base + "/my-handbook.pdf");
    expect(renamed).toBe(base + "/" + encodeURIComponent("دليل-الفريق-٢٠٢٦") + ".pdf");
    for (const name of [file, old, renamed]) expect(originalUploadPath(name)).toBe(file);
    expect(namedUploadUrl(renamed, "Team.v2")).toBe(base + "/team-v2.pdf");
    expect(namedUploadUrl(file, "Team.v3")).toBe(base + "/team-v3.pdf");
    expect(namedUploadUrl(file, "Team.2026")).toBe(base + "/team-2026.pdf");
    expect(namedUploadUrl(file.replace("789abc", "789def"), "My Handbook.pdf")).not.toBe(old);
  });

  it("bounds and encodes the display segment without passing path syntax through", () => {
    expect(namedUploadUrl(file, "../Team %2f \\ Demo?.pdf")).toBe(base + "/team-2f-demo.pdf");
    expect(namedUploadUrl(file, "a".repeat(240))).toBe(base + "/" + "a".repeat(80) + ".pdf");
    for (const name of [null, "", "..", "🖼️.png"]) expect(namedUploadUrl(file, name)).toBe(file);
  });

  it("does not rewrite custom, signed or malformed URLs", () => {
    for (const path of [
      "https://cdn.example.test" + file,
      file + "?version=1",
      "/uploads/other/logo.png",
      "/uploads/media/not-a-uuid/logo.png",
      base + "/%2fimage.pdf",
      base + "/%zz.pdf",
      base + "/../secret.pdf"
    ]) {
      expect(namedUploadUrl(path, "logo")).toBe(path);
      expect(originalUploadPath(path)).toBe(path);
    }
  });
});
