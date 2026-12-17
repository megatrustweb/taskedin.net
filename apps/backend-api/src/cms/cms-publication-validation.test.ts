import { join, resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

import {
  validatePublishedCustomCodeSections,
  validatePagePurposeReadiness,
  validatePublicMediaReadiness
} from "./cms-publication-validation.js";

function customCodeSection(overrides: Record<string, unknown> = {}) {
  return {
    id: "custom-1",
    status: "ACTIVE",
    rendererKey: "custom_code",
    contentAr: { version: 1, html: "<p>مرحبًا</p>", frameTitle: "محتوى مخصص" },
    contentEn: { version: 1, html: "<p>Hello</p>", frameTitle: "Custom content" },
    config: {
      version: 1,
      css: ".x { color: red; }",
      javascript: "",
      javascriptEnabled: false,
      frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
    },
    ...overrides
  };
}

const repositoryRoot = resolve("test-fixtures/taskedin-cms");
const localMediaOptions = { repositoryRoot, configuredUploadDirectory: "uploads" };

describe("validatePublicMediaReadiness", () => {
  it("reports referenced IDs that do not have an active Media Library row", async () => {
    await expect(
      validatePublicMediaReadiness({
        canReadFile: vi.fn(),
        localMediaOptions,
        mediaFiles: [],
        mediaIds: ["hero-desktop", "hero-desktop"]
      })
    ).resolves.toEqual({ missingIds: ["hero-desktop"] });
  });

  it("reports a local media row whose file is absent", async () => {
    const canReadFile = vi.fn().mockResolvedValue(false);

    await expect(
      validatePublicMediaReadiness({
        canReadFile,
        localMediaOptions,
        mediaFiles: [
          {
            id: "hero-desktop",
            storageProvider: "LOCAL_PLACEHOLDER",
            storageKey: "public-design/missing.png",
            publicUrl: "/uploads/public-design/missing.png"
          }
        ],
        mediaIds: ["hero-desktop"]
      })
    ).resolves.toEqual({ missingIds: ["hero-desktop"] });
    expect(canReadFile).toHaveBeenCalledWith(
      join(repositoryRoot, "uploads", "public-design/missing.png")
    );
  });

  it("accepts a readable canonical or legacy local media row", async () => {
    const canReadFile = vi.fn().mockResolvedValue(true);

    await expect(
      validatePublicMediaReadiness({
        canReadFile,
        localMediaOptions,
        mediaFiles: [
          {
            id: "hero-desktop",
            storageProvider: "LOCAL_PLACEHOLDER",
            storageKey: "local/public-design/hero.png",
            publicUrl: "/uploads/public-design/hero.png"
          }
        ],
        mediaIds: ["hero-desktop"]
      })
    ).resolves.toEqual({ missingIds: [] });
  });

  it("does not require a local filesystem check for an active S3 row", async () => {
    const canReadFile = vi.fn();

    await expect(
      validatePublicMediaReadiness({
        canReadFile,
        localMediaOptions,
        mediaFiles: [
          {
            id: "hero-desktop",
            storageProvider: "S3",
            storageKey: "public/hero.png",
            publicUrl: "https://cdn.example.test/public/hero.png"
          }
        ],
        mediaIds: ["hero-desktop"]
      })
    ).resolves.toEqual({ missingIds: [] });
    expect(canReadFile).not.toHaveBeenCalled();
  });
});

describe("validatePagePurposeReadiness", () => {
  it("requires the contact form renderer and at least one active request type", () => {
    expect(
      validatePagePurposeReadiness({
        purpose: "CONTACT",
        sections: [],
        hasBlogPost: false,
        activeRequestTypeCount: 0
      })
    ).toEqual({
      valid: false,
      issues: expect.arrayContaining([
        expect.objectContaining({ code: "CONTACT_FORM_SECTION_MISSING" }),
        expect.objectContaining({ code: "CONTACT_REQUEST_TYPES_MISSING" })
      ])
    });
  });

  it("requires a BlogPost relationship for BLOG_POST pages", () => {
    expect(
      validatePagePurposeReadiness({
        purpose: "BLOG_POST",
        sections: [{ status: "ACTIVE", rendererKey: "blog_post_content" }],
        hasBlogPost: false,
        activeRequestTypeCount: 0
      })
    ).toEqual({
      valid: false,
      issues: [expect.objectContaining({ code: "BLOG_POST_RELATION_MISSING" })]
    });
  });

  it("does not apply template-level section requirements to ordinary purposes", () => {
    expect(
      validatePagePurposeReadiness({
        purpose: "ABOUT",
        sections: [],
        hasBlogPost: false,
        activeRequestTypeCount: 0
      })
    ).toEqual({ valid: true, issues: [] });
  });
});

describe("validatePublishedCustomCodeSections", () => {
  it("accepts complete bilingual active source", () => {
    expect(validatePublishedCustomCodeSections([customCodeSection()])).toEqual({
      valid: true,
      issues: []
    });
  });

  it.each([
    [
      "contentAr.html",
      customCodeSection({
        contentAr: { version: 1, html: "   ", frameTitle: "محتوى مخصص" }
      }),
      "CUSTOM_CODE_CONTENT_REQUIRED"
    ],
    [
      "contentEn.html",
      customCodeSection({
        contentEn: { version: 1, html: "", frameTitle: "Custom content" }
      }),
      "CUSTOM_CODE_CONTENT_REQUIRED"
    ],
    [
      "contentEn.html",
      customCodeSection({
        contentEn: {
          version: 1,
          html: "<p> &nbsp; </p><!-- empty -->",
          frameTitle: "Custom content"
        }
      }),
      "CUSTOM_CODE_CONTENT_REQUIRED"
    ],
    [
      "contentAr.frameTitle",
      customCodeSection({
        contentAr: { version: 1, html: "<p>مرحبًا</p>", frameTitle: " " }
      }),
      "CUSTOM_CODE_FRAME_TITLE_REQUIRED"
    ],
    [
      "contentEn.frameTitle",
      customCodeSection({
        contentEn: { version: 1, html: "<p>Hello</p>", frameTitle: "" }
      }),
      "CUSTOM_CODE_FRAME_TITLE_REQUIRED"
    ]
  ])("rejects blank published %s", (field, section, code) => {
    expect(validatePublishedCustomCodeSections([section])).toEqual({
      valid: false,
      issues: [expect.objectContaining({ code, sectionId: "custom-1", field })]
    });
  });

  it.each([
    ["corrupt config", customCodeSection({ config: { version: 999 } })],
    [
      "policy-invalid source",
      customCodeSection({
        contentEn: {
          version: 1,
          html: '<img src="https://secret-source-marker.example/pixel.png">',
          frameTitle: "Custom"
        }
      })
    ]
  ])("rejects %s without exposing source", (_label, section) => {
    const result = validatePublishedCustomCodeSections([section]);

    expect(result).toEqual({
      valid: false,
      issues: [expect.objectContaining({ code: "CUSTOM_CODE_SOURCE_INVALID" })]
    });
    expect(JSON.stringify(result)).not.toContain("secret-source-marker");
  });

  it("rejects more than three active instances but ignores hidden custom-code Sections", () => {
    const active = Array.from({ length: 4 }, (_, index) =>
      customCodeSection({ id: `custom-${index + 1}` })
    );
    const hidden = customCodeSection({
      id: "custom-hidden",
      status: "DRAFT",
      config: { version: 999 }
    });

    expect(validatePublishedCustomCodeSections([...active, hidden])).toEqual({
      valid: false,
      issues: [
        expect.objectContaining({
          code: "CUSTOM_CODE_INSTANCE_LIMIT",
          maximum: 3
        })
      ]
    });
    expect(validatePublishedCustomCodeSections([hidden])).toEqual({ valid: true, issues: [] });
  });
});
