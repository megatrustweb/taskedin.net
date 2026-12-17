import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { PagePublicationService } from "./page-publication.service.js";

function section(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "section-custom",
    status: "ACTIVE",
    config: {
      version: 1,
      css: "",
      javascript: "",
      javascriptEnabled: false,
      frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
    },
    contentAr: { version: 1, html: "", frameTitle: "" },
    contentEn: { version: 1, html: "", frameTitle: "" },
    widgetDefinition: { key: "custom_code" },
    ...overrides
  };
}

function createHarness(widgets = [section()]) {
  const prisma = {
    page: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: "page-contact",
          purpose: "CONTACT",
          blogPost: null,
          widgets
        }
      ])
    },
    requestType: { count: vi.fn().mockResolvedValue(0) },
    mediaFile: { findMany: vi.fn().mockResolvedValue([]) }
  };
  const service = new PagePublicationService(
    prisma as unknown as ConstructorParameters<typeof PagePublicationService>[0]
  );
  return { prisma, service };
}

describe("PagePublicationService custom-code readiness", () => {
  it("aggregates custom-code, Contact, and existing Page readiness issues", async () => {
    const { service } = createHarness();

    try {
      await service.validateMany(["page-contact"]);
      throw new Error("Expected publication validation failure.");
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as BadRequestException).getResponse()).toEqual({
        code: "PAGE_PUBLICATION_INVALID",
        message: "One or more pages do not meet publication requirements.",
        pages: [
          {
            pageId: "page-contact",
            issues: expect.arrayContaining([
              expect.objectContaining({ code: "CONTACT_FORM_SECTION_MISSING" }),
              expect.objectContaining({ code: "CONTACT_REQUEST_TYPES_MISSING" }),
              expect.objectContaining({
                code: "CUSTOM_CODE_CONTENT_REQUIRED",
                field: "contentAr.html"
              })
            ])
          }
        ]
      });
    }
  });

  it("accepts valid custom code while preserving ordinary readiness behavior", async () => {
    const validCustom = section({
      contentAr: { version: 1, html: "<p>مرحبًا</p>", frameTitle: "مخصص" },
      contentEn: { version: 1, html: "<p>Hello</p>", frameTitle: "Custom" }
    });
    const contactForm = {
      id: "section-form",
      status: "ACTIVE",
      config: null,
      contentAr: {},
      contentEn: {},
      widgetDefinition: { key: "service_request_form" }
    };
    const { prisma, service } = createHarness([validCustom, contactForm]);
    prisma.requestType.count.mockResolvedValue(1);

    await expect(service.validateMany(["page-contact"])).resolves.toBeUndefined();
  });
});
