import { execFileSync } from "node:child_process";
import { linkSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import type { ContentSyncManifestV1 } from "./contracts.js";
import { createContentArchive, readContentArchive } from "./package-archive.js";

const manifest = {
  formatVersion: 1 as const,
  sourceMigrationFingerprint: "migration-hash",
  sourceCommit: "abc123",
  createdAt: "2026-10-01T00:00:00.000Z",
  selectedNaturalKeys: ["widget:hero"],
  exclusions: [],
  counts: { widget: 1 },
  memberSha256: {}
} satisfies ContentSyncManifestV1;

describe("CMS content package archives", () => {
  it("creates and verifies only declared regular members", async () => {
    const directory = mkdtempSync(join(tmpdir(), "taskedin-content-archive-"));
    const outputPath = resolve(directory, "content.tar.gz");
    const summary = await createContentArchive({
      outputPath,
      manifest,
      records: { widget: [{ naturalKey: "widget:hero", sourceId: "w1", data: { key: "hero" } }] },
      references: [],
      media: [{ path: "media/brand/logo.svg", bytes: new TextEncoder().encode("logo") }]
    });

    expect(summary.path).toBe(outputPath);
    expect(summary.sha256).toMatch(/^[a-f0-9]{64}$/u);
    expect(summary.members).toEqual([
      "checksums.sha256",
      "manifest.json",
      "media/brand/logo.svg",
      "records.json",
      "references.json"
    ]);
    const verified = await readContentArchive(outputPath);
    expect(verified.manifest.formatVersion).toBe(1);
    expect([...verified.media.get("media/brand/logo.svg")!]).toEqual([
      ...new TextEncoder().encode("logo")
    ]);
  });

  it("refuses to overwrite an existing archive", async () => {
    const directory = mkdtempSync(join(tmpdir(), "taskedin-content-overwrite-"));
    const outputPath = resolve(directory, "content.tar.gz");
    writeFileSync(outputPath, "occupied");
    await expect(
      createContentArchive({ outputPath, manifest, records: {}, references: [], media: [] })
    ).rejects.toThrow(/already exists/u);
  });

  it.each([
    "../escape",
    "/absolute",
    "C:/absolute",
    "media\\evil",
    "media/./evil",
    "media//evil",
    "media/\u0001evil"
  ])("rejects unsafe member path %j", async (path) => {
    const directory = mkdtempSync(join(tmpdir(), "taskedin-content-path-"));
    await expect(
      createContentArchive({
        outputPath: resolve(directory, "content.tar.gz"),
        manifest,
        records: {},
        references: [],
        media: [{ path, bytes: new Uint8Array([1]) }]
      })
    ).rejects.toThrow(/unsafe/iu);
  });

  it("rejects checksum drift and undeclared archive members", async () => {
    const directory = mkdtempSync(join(tmpdir(), "taskedin-content-tamper-"));
    const outputPath = resolve(directory, "content.tar.gz");
    await createContentArchive({ outputPath, manifest, records: {}, references: [], media: [] });

    const extracted = join(directory, "extracted");
    execFileSync("tar", ["-xzf", outputPath, "-C", directory]);
    writeFileSync(join(directory, "records.json"), "{}\n", "utf8");
    writeFileSync(join(directory, "undeclared.txt"), "bad", "utf8");
    execFileSync("tar", [
      "-czf",
      join(directory, "tampered.tar.gz"),
      "-C",
      directory,
      "manifest.json",
      "records.json",
      "references.json",
      "checksums.sha256",
      "undeclared.txt"
    ]);

    await expect(readContentArchive(join(directory, "tampered.tar.gz"))).rejects.toThrow(
      /undeclared|checksum/u
    );
    expect(readFileSync(outputPath).byteLength).toBeGreaterThan(0);
    expect(extracted).toContain("extracted");
  });

  it.each(["symlink", "hardlink"] as const)(
    "rejects %s members in otherwise valid packages",
    async (kind) => {
      if (kind === "symlink" && process.platform === "win32") return;
      const directory = mkdtempSync(join(tmpdir(), "taskedin-content-link-"));
      const regularArchivePath = join(directory, "regular.tar.gz");
      const summary = await createContentArchive({
        outputPath: regularArchivePath,
        manifest,
        records: {},
        references: [],
        media: ["media/target.bin", "media/link.bin"].map((path) => ({
          path,
          bytes: new TextEncoder().encode("same-content")
        }))
      });
      await expect(readContentArchive(regularArchivePath)).resolves.toMatchObject({
        members: summary.members
      });
      execFileSync("tar", ["-xzf", regularArchivePath, "-C", directory]);
      const linkPath = join(directory, "media", "link.bin");
      rmSync(linkPath);
      if (kind === "symlink") symlinkSync("target.bin", linkPath);
      else linkSync(join(directory, "media", "target.bin"), linkPath);

      const archivePath = join(directory, `${kind}.tar.gz`);
      const members = [
        ...summary.members.filter((member) => !member.startsWith("media/")),
        "media/target.bin",
        "media/link.bin"
      ];
      execFileSync("tar", ["-czf", archivePath, "-C", directory, ...members]);
      const listing = execFileSync("tar", ["-tvzf", archivePath], { encoding: "utf8" });
      expect(
        listing.split(/\r?\n/u).some((line) => line[0] === (kind === "symlink" ? "l" : "h"))
      ).toBe(true);
      await expect(readContentArchive(archivePath)).rejects.toThrow(/regular file|symlink/u);
    }
  );
});
