import { describe, expect, it, vi } from "vitest";

import {
  buildPreviewPayload,
  notifyPreviewParentReady,
  parsePreviewMessage,
  previewMessageTypes,
  restartPreviewFrameHandshake,
  toPreviewPage
} from "./use-preview-bridge";
import type { PopupPreviewPayload } from "./use-preview-bridge";
import { previewCategories, referencedCategoryIds } from "./use-category-preview";
import type { CompositionOwner, SectionEditorSubject } from "./types";
import type { CustomCodePreviewStates } from "./custom-code-preview-state";

const owner: CompositionOwner = {
  id: "page-1",
  titleAr: "صفحة",
  titleEn: "Page",
  slugAr: "page-ar",
  slugEn: "page",
  purpose: "STANDARD",
  status: "DRAFT",
  compositionMode: "TEMPLATE",
  version: 3
};

const section: SectionEditorSubject = {
  id: "section-1",
  ownerId: "page-1",
  blockDefinitionId: "block-1",
  blockKey: "standard.rich_text.default",
  blockNameAr: "نص",
  blockNameEn: "Rich text",
  category: "content",
  rendererDefinitionId: "renderer-1",
  rendererKey: "rich_text",
  contentAr: { heading: "العنوان" },
  contentEn: { heading: "Heading" },
  config: {},
  ordering: 0,
  status: "ACTIVE",
  version: 1
};

it("limits unpublished preview data to the categories on bilingual cards", () => {
  const ids = referencedCategoryIds([
    {
      ...section,
      rendererKey: "cards_grid",
      contentAr: { cards_grid: [{ featureCategoryId: "cat" }] },
      contentEn: { cards_grid: [{ featureCategoryId: "cat" }] }
    },
    {
      ...section,
      rendererKey: "feature_listing",
      contentEn: { featureHighlights: [{ featureCategoryId: "second" }] }
    }
  ]);
  expect([...ids]).toEqual(["cat", "second"]);
  const imageMediaId = "526c04ab-e01b-402e-b87e-df0c6b046f52";
  const file = {
    id: imageMediaId,
    altTextAr: "",
    altTextEn: "",
    url: "/uploads/a.png",
    mimeType: "image/png" as const,
    variants: []
  };
  const row = {
    id: "cat",
    nameEn: "Tasks",
    nameAr: "مهام",
    slugAr: "مهام",
    slugEn: "tasks",
    ordering: 19,
    imageMediaId,
    previewMedia: [file, { ...file, id: "extra" }]
  };
  const result = previewCategories(ids, [row, { ...row, id: "unlinked" }]);
  expect(result.categories.map((c) => c.id)).toEqual(["cat"]);
  expect(result.categories[0]).not.toHaveProperty("ordering");
  expect(result.media).toEqual([file]);
});

const customSection: SectionEditorSubject = {
  ...section,
  id: "custom-section",
  blockDefinitionId: "custom-block",
  blockKey: "global.custom_code.sandboxed",
  rendererDefinitionId: "custom-renderer",
  rendererKey: "custom_code",
  contentAr: { version: 1, html: "<p>عربي</p>", frameTitle: "محتوى مخصص" },
  contentEn: { version: 1, html: "<p>English</p>", frameTitle: "Custom content" },
  config: {
    version: 1,
    css: "p { color: red; }",
    javascript: "console.log('preview')",
    javascriptEnabled: true,
    frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
  }
};

const customCodePreview: CustomCodePreviewStates = {
  "custom-section": {
    executeJavaScript: false,
    instanceToken: "22222222-2222-4222-8222-222222222222"
  }
};

describe("preview bridge", () => {
  it("prompts a loaded preview to repeat its ready handshake", () => {
    const postMessage = vi.fn();

    notifyPreviewParentReady({ postMessage } as unknown as Window, "https://public.taskedin.test");

    expect(postMessage).toHaveBeenCalledWith(
      { type: previewMessageTypes.parentReady },
      "https://public.taskedin.test"
    );
  });

  it("restarts the ready handshake when frame load follows an early ready message", () => {
    const markAwaiting = vi.fn();
    const postMessage = vi.fn();
    restartPreviewFrameHandshake({ postMessage }, "https://public.taskedin.test", markAwaiting);

    expect(markAwaiting).toHaveBeenCalledOnce();
    expect(postMessage).toHaveBeenCalledOnce();
    expect(postMessage).toHaveBeenCalledWith(
      { type: "taskedin:preview-parent-ready" },
      "https://public.taskedin.test"
    );
  });

  it("converts sections to public-preview widgets only at the preview boundary", () => {
    const page = toPreviewPage(owner, [section]);

    expect(page).not.toHaveProperty("sections");
    expect(page.widgets).toEqual([
      expect.objectContaining({
        id: "section-1",
        widgetDefinitionId: "renderer-1",
        widgetDefinition: expect.objectContaining({ key: "rich_text" })
      })
    ]);
  });

  it("adds ephemeral runtime metadata only to protected custom-code preview widgets", () => {
    const standardBefore = toPreviewPage(owner, [section]).widgets[0];
    const page = toPreviewPage(owner, [section, customSection], customCodePreview);

    expect(page.widgets[0]).toEqual(standardBefore);
    expect(page.widgets[0]).not.toHaveProperty("customCodePreview");
    expect(page.widgets[1]).toMatchObject({
      id: "custom-section",
      customCodePreview: customCodePreview["custom-section"]
    });
    expect(page.widgets[1]?.contentEn).toEqual(customSection.contentEn);
    expect(page.widgets[1]?.config).toEqual(customSection.config);
  });

  it("builds the bilingual preview payload with media and viewport state", () => {
    const input = {
      adminLocale: "ar" as const,
      colorScheme: "dark" as const,
      language: "en" as const,
      media: [],
      owner,
      sections: [section],
      selectedSectionId: "section-1",
      viewportHeight: 900
    };

    expect(buildPreviewPayload(input)).toMatchObject({
      adminLocale: "ar",
      colorScheme: "dark",
      language: "en",
      media: [],
      mode: "composition",
      selectedWidgetId: "section-1",
      viewportHeight: 900,
      page: { widgets: [expect.objectContaining({ id: "section-1" })] }
    });
  });

  it("keeps preview execution state out of persisted/top-level payload fields", () => {
    const payload = buildPreviewPayload({
      adminLocale: "en",
      colorScheme: "system",
      customCodePreview,
      language: "en",
      media: [],
      owner,
      sections: [customSection],
      selectedSectionId: customSection.id,
      viewportHeight: 900
    });

    expect(payload).not.toHaveProperty("customCodePreview");
    expect(payload).not.toHaveProperty("executeJavaScript");
    expect(payload.page.widgets[0]).toHaveProperty(
      "customCodePreview",
      customCodePreview["custom-section"]
    );
  });

  it("never attaches a live sandbox runtime to an isolated thumbnail", () => {
    const payload = buildPreviewPayload({
      adminLocale: "en",
      colorScheme: "light",
      customCodePreview,
      language: "en",
      media: [],
      mode: "thumbnail",
      owner,
      sections: [customSection],
      viewportHeight: 560
    });
    expect(payload.mode).toBe("thumbnail");
    expect(payload.page.widgets[0]).not.toHaveProperty("customCodePreview");
  });

  it("keeps popup preview payloads separate from Page composition payloads", () => {
    const payload: PopupPreviewPayload = {
      adminLocale: "ar",
      colorScheme: "system",
      language: "en",
      media: [],
      mode: "popup",
      popup: {
        id: "campaign-1",
        kind: "OFFER",
        publicRevision: 1,
        delayMs: 3000,
        content: {
          headline: "Offer",
          description: "Description",
          benefits: [],
          ctaLabel: "",
          dismissLabel: "Don't show again",
          closeLabel: "Close",
          imageAlt: "Offer image"
        },
        cta: null,
        media: {
          id: "media-1",
          url: "/offer.webp",
          mimeType: "image/webp",
          altText: "Offer image",
          variants: []
        }
      },
      viewportHeight: 900
    };
    expect(payload).toMatchObject({
      colorScheme: "system",
      mode: "popup",
      popup: { id: "campaign-1" }
    });
    expect(payload).not.toHaveProperty("page");
  });

  it("accepts only bounded diagnostics for the selected Section and current run", () => {
    const frame = {} as Window;
    const expected = {
      origin: "https://public.taskedin.test",
      source: frame,
      customCode: {
        acceptedCount: 0,
        preview: customCodePreview,
        selectedSectionId: "custom-section"
      }
    };
    const diagnostic = {
      type: "taskedin:custom-code-diagnostics",
      sectionId: "custom-section",
      instanceToken: "22222222-2222-4222-8222-222222222222",
      diagnostic: { type: "console", level: "warn", message: "Preview warning" }
    };

    expect(
      parsePreviewMessage({ data: diagnostic, origin: expected.origin, source: frame }, expected)
    ).toEqual({
      instanceToken: diagnostic.instanceToken,
      message: "[warn] Preview warning",
      sectionId: "custom-section",
      type: "custom-code-diagnostic"
    });
    const maximum = parsePreviewMessage(
      {
        data: {
          ...diagnostic,
          diagnostic: { type: "console", level: "warn", message: "x".repeat(4096) }
        },
        origin: expected.origin,
        source: frame
      },
      expected
    );
    expect(maximum?.type).toBe("custom-code-diagnostic");
    expect(
      new TextEncoder().encode(maximum?.type === "custom-code-diagnostic" ? maximum.message : "")
        .byteLength
    ).toBeLessThanOrEqual(4096);
    expect(
      parsePreviewMessage(
        { data: diagnostic, origin: "https://evil.test", source: frame },
        expected
      )
    ).toBeNull();
    expect(
      parsePreviewMessage(
        { data: diagnostic, origin: expected.origin, source: {} as Window },
        expected
      )
    ).toBeNull();
    expect(
      parsePreviewMessage(
        { data: { ...diagnostic, sectionId: "other" }, origin: expected.origin, source: frame },
        expected
      )
    ).toBeNull();
    expect(
      parsePreviewMessage(
        {
          data: { ...diagnostic, instanceToken: "33333333-3333-4333-8333-333333333333" },
          origin: expected.origin,
          source: frame
        },
        expected
      )
    ).toBeNull();
    expect(
      parsePreviewMessage(
        {
          data: {
            ...diagnostic,
            diagnostic: { type: "console", level: "warn", message: "x".repeat(4097) }
          },
          origin: expected.origin,
          source: frame
        },
        expected
      )
    ).toBeNull();
    expect(
      parsePreviewMessage(
        { data: diagnostic, origin: expected.origin, source: frame },
        { ...expected, customCode: { ...expected.customCode, acceptedCount: 100 } }
      )
    ).toBeNull();
  });
});
