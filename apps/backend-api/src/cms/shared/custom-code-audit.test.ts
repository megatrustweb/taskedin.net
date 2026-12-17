import { describe, expect, it } from "vitest";

import type { CustomCodeWrite } from "@taskedin/shared-types-validation";
import { customCodeAuditMetadata } from "./custom-code-audit.js";

describe("customCodeAuditMetadata", () => {
  it("returns only stable field names, UTF-8 byte lengths, and pinned SHA-256 hashes", () => {
    const source: CustomCodeWrite = {
      contentAr: { version: 1, html: "<p>مرحبًا</p>", frameTitle: "مخصص" },
      contentEn: { version: 1, html: "<p>Hello</p>", frameTitle: "Custom" },
      config: {
        version: 1,
        css: ".x{color:red}",
        javascript: 'console.log("ok")',
        javascriptEnabled: true,
        frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
      }
    };

    const metadata = customCodeAuditMetadata(source);

    expect(metadata).toEqual({
      customCodeFields: {
        "contentAr.html": {
          utf8Bytes: 19,
          sha256: "bbf5160aa9dfef805da4ed3f461c3c00a60f4b86385dabc1ea508fb7b354146c"
        },
        "contentEn.html": {
          utf8Bytes: 12,
          sha256: "d0a26d23e9d8e0538fd47e7bc502d26cf6c320e8daaec7c8521d4769530f5900"
        },
        "config.css": {
          utf8Bytes: 13,
          sha256: "ead9efd4d833099f18a43ab3a947a0ab9e2bb8aa0505334fff7feae0edeb2f2e"
        },
        "config.javascript": {
          utf8Bytes: 17,
          sha256: "02a83cd560777ec0e33d85bc9dc50fec8de108c55c945443cb608bfa65be9884"
        }
      }
    });
    const serialized = JSON.stringify(metadata);
    expect(serialized).not.toContain("مرحبًا");
    expect(serialized).not.toContain("Hello");
    expect(serialized).not.toContain("console.log");
    expect(serialized).not.toContain("diagnostic");
  });
});
