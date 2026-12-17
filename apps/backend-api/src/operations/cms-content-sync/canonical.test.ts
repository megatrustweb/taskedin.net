import { describe, expect, it } from "vitest";

import { canonicalStringify, semanticFingerprint, sha256Hex } from "./canonical.js";

describe("canonical CMS content hashes", () => {
  it("sorts object keys recursively while preserving array order", () => {
    expect(canonicalStringify({ z: 1, a: { y: 2, x: 3 } })).toBe('{"a":{"x":3,"y":2},"z":1}');
    expect(canonicalStringify([2, 1])).not.toBe(canonicalStringify([1, 2]));
  });

  it("hashes strings and bytes deterministically", () => {
    expect(sha256Hex("taskedin")).toMatch(/^[a-f0-9]{64}$/u);
    expect(sha256Hex("taskedin")).toBe(sha256Hex(new TextEncoder().encode("taskedin")));
  });

  it("ignores environment and ownership fields in semantic fingerprints", () => {
    const left = {
      id: "source-id",
      createdById: "source-user",
      updatedById: "source-user",
      uploadedById: "source-user",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
      storageProvider: "S3",
      bucket: "local",
      publicUrl: "http://minio.local/media/a.png",
      version: 3,
      contentAr: { title: "مرحبا" },
      contentEn: { title: "Hello" },
      ordering: 2,
      status: "ACTIVE"
    };
    const right = {
      ...left,
      id: "target-id",
      createdById: null,
      updatedById: null,
      uploadedById: null,
      createdAt: "2026-09-01T00:00:00.000Z",
      updatedAt: "2026-09-02T00:00:00.000Z",
      storageProvider: "LOCAL",
      bucket: null,
      publicUrl: "/uploads/a.png",
      version: 99
    };

    expect(semanticFingerprint(left)).toBe(semanticFingerprint(right));
  });

  it.each([
    ["Arabic content", { contentAr: { title: "مختلف" } }],
    ["English content", { contentEn: { title: "Different" } }],
    ["ordering", { ordering: 7 }],
    ["status", { status: "ARCHIVED" }],
    ["Block schema revision", { schemaVersion: 4 }],
    ["Block catalogue revision", { catalogRevision: 8 }],
    ["Template revision", { revision: 5 }],
    ["Page composition", { compositionMode: "CUSTOM" }]
  ])("changes when %s changes", (_label, change) => {
    const base = {
      contentAr: { title: "مرحبا" },
      contentEn: { title: "Hello" },
      ordering: 2,
      status: "ACTIVE",
      schemaVersion: 1,
      catalogRevision: 1,
      revision: 1,
      compositionMode: "TEMPLATE"
    };
    expect(semanticFingerprint(base)).not.toBe(semanticFingerprint({ ...base, ...change }));
  });
});
