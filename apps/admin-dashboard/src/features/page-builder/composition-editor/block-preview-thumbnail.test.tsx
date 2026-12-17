import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  BlockPreviewThumbnail,
  BlockPreviewFailure,
  blockPreviewFrameKey,
  buildBlockThumbnailPayload,
  getCachedBlockDefinition,
  nextBlockPreviewInstance,
  notifyBlockPreviewFrameLoaded,
  postBlockPreviewPayloadIfReady,
  resolveBlockPreview
} from "./block-preview-thumbnail";
import { AdminColorSchemeProvider } from "../../../components/shell/admin-color-scheme-provider";
import { emptyPagination } from "../blocks/blocks-library-view";
import { createPickerPreviewLoader } from "./block-picker-previews";
import type { BlockOption, PickerBlockSource } from "./types";
import type { BlockDefinition, PreviewBlockSummary } from "../types";

const option: BlockOption = {
  id: "block-1",
  key: "home.hero.homeHeroV2",
  nameAr: "واجهة الرئيسية",
  nameEn: "Home Hero — Device Showcase",
  category: "hero",
  rendererKey: "hero"
};

const definition: BlockDefinition = {
  ...option,
  descriptionAr: null,
  descriptionEn: null,
  styleKey: "homeHeroV2",
  status: "ACTIVE",
  version: 2,
  updatedAt: "2026-09-18T08:00:00.000Z",
  rendererDefinitionId: "renderer-1",
  renderer: { id: "renderer-1", key: "hero", schema: { type: "object" } },
  usage: { pageCount: 1, templateCount: 1 },
  defaultContentAr: { title: "عنوان عربي" },
  defaultContentEn: { title: "English title" },
  defaultConfig: { alignment: "center" },
  catalogRevision: 3,
  schemaVersion: 1,
  previewMedia: []
};

const projectedBlock: PreviewBlockSummary = {
  id: definition.id,
  key: definition.key,
  nameAr: definition.nameAr,
  nameEn: definition.nameEn,
  descriptionAr: definition.descriptionAr,
  descriptionEn: definition.descriptionEn,
  category: definition.category,
  styleKey: definition.styleKey,
  status: definition.status,
  version: definition.version,
  updatedAt: definition.updatedAt,
  rendererDefinitionId: definition.rendererDefinitionId,
  renderer: { key: definition.renderer.key },
  usage: definition.usage,
  preview: {
    defaultContentAr: definition.defaultContentAr,
    defaultContentEn: definition.defaultContentEn,
    defaultConfig: definition.defaultConfig,
    catalogRevision: definition.catalogRevision,
    schemaVersion: definition.schemaVersion,
    renderer: definition.renderer,
    previewMedia: definition.previewMedia
  }
};

describe("BlockPreviewThumbnail", () => {
  it("renders a shaped loading state before the card approaches the viewport", () => {
    const markup = renderToStaticMarkup(
      <AdminColorSchemeProvider initialPreference="dark">
        <BlockPreviewThumbnail
          block={projectedBlock}
          previewBaseUrl="https://public.taskedin.test"
        />
      </AdminColorSchemeProvider>
    );

    expect(markup).toContain('class="block-preview-thumbnail__loading"');
    expect(markup).toContain('title="Home Hero — Device Showcase preview"');
    expect(markup).toContain('data-preview-source="projection"');
  });

  it("builds an isolated thumbnail payload from authentic Block defaults", () => {
    const payload = buildBlockThumbnailPayload(projectedBlock, "en", "dark");

    expect(payload).toMatchObject({
      capabilities: undefined,
      colorScheme: "dark",
      language: "en",
      media: [],
      mode: "thumbnail",
      viewportHeight: 720,
      page: {
        widgets: [
          expect.objectContaining({
            blockDefinitionId: "block-1",
            contentAr: { title: "عنوان عربي" },
            contentEn: { title: "English title" },
            config: { alignment: "center" },
            widgetDefinition: expect.objectContaining({ key: "hero" })
          })
        ]
      }
    });
  });

  it.each(["ar", "en"] as const)(
    "keeps policy defaults independent of labels in %s",
    (language) => {
      const policy = {
        ...projectedBlock,
        key: "policy.inner_hero.policyHero",
        preview: {
          ...projectedBlock.preview,
          renderer: { ...projectedBlock.preview.renderer, key: "inner_hero" },
          defaultConfig: { policy: { effectiveDate: null, showBreadcrumb: false } },
          defaultContentAr: { title: "سياسة الخصوصية", languageValue: "العربية" },
          defaultContentEn: { title: "Privacy Policy", languageValue: "English" }
        }
      };
      const { page } = buildBlockThumbnailPayload(policy, language, "light");
      expect(page.purpose).toBe("POLICY");
      expect(page.widgets[0]).toMatchObject({
        config: policy.preview.defaultConfig,
        contentAr: policy.preview.defaultContentAr,
        contentEn: policy.preview.defaultContentEn
      });
      expect(page).not.toHaveProperty("blogPost");
    }
  );

  it("requests only the visible page of filtered Block projections and reuses the result", async () => {
    const options = Array.from({ length: 24 }, (_, index) => ({ ...option, id: String(index) }));
    const listBlocks = vi.fn<PickerBlockSource["listBlocks"]>().mockResolvedValue({
      categories: ["hero"],
      items: options.slice(10, 20).map(({ id }) => ({ ...projectedBlock, id })),
      pagination: emptyPagination
    });
    const source = { listBlocks, block: vi.fn() };
    const load = createPickerPreviewLoader(source, options, {
      search: " واجهة ",
      category: "hero",
      family: "hero"
    });
    expect(listBlocks).not.toHaveBeenCalled();
    const [first, second] = await Promise.all([load("13"), load("14")]);
    expect(first.defaultContentAr).toEqual(definition.defaultContentAr);
    expect(second.defaultContentEn).toEqual(definition.defaultContentEn);
    expect(second.id).toBe("14");
    expect(source.block).not.toHaveBeenCalled();
    expect(listBlocks).toHaveBeenCalledOnce();
    expect(Object.fromEntries(new URLSearchParams(listBlocks.mock.calls[0]?.[0]))).toEqual({
      page: "2",
      pageSize: "10",
      search: "واجهة",
      category: "hero",
      family: "hero",
      status: "ACTIVE",
      includePreview: "true"
    });
  });

  it("evicts failed requests and only falls back by ID when a projection is missing", async () => {
    const source = {
      listBlocks: vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValue({ items: [] }),
      block: vi.fn(async () => definition)
    };
    const load = createPickerPreviewLoader(source, [option], {
      search: "",
      category: "",
      family: ""
    });
    const cache = new Map<string, Promise<BlockDefinition>>();
    const retry = () => getCachedBlockDefinition(cache, load, option.id);
    await expect(retry()).rejects.toThrow();
    expect(source.block).not.toHaveBeenCalled();
    await expect(retry()).resolves.toBe(definition);
    expect(source.listBlocks).toHaveBeenCalledTimes(2);
    expect(source.block).toHaveBeenCalledWith(option.id);
  });

  it("caches one detail Promise per Block ID", async () => {
    const cache = new Map<string, Promise<BlockDefinition>>();
    const loader = vi.fn(async () => definition);

    const first = getCachedBlockDefinition(cache, loader, definition.id);
    const second = getCachedBlockDefinition(cache, loader, definition.id);

    expect(first).toBe(second);
    await expect(first).resolves.toBe(definition);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("maps a rejected detail request to the textual fallback state", async () => {
    await expect(
      resolveBlockPreview(vi.fn().mockRejectedValue(new Error("offline")), definition.id)
    ).resolves.toEqual({ reason: "UNAVAILABLE", status: "error" });
  });

  it("offers an accessible retry that remounts only the iframe instance", () => {
    const markup = renderToStaticMarkup(<BlockPreviewFailure onRetry={vi.fn()} />);

    expect(markup).toContain("Preview unavailable");
    expect(markup).toContain("Retry preview");
    expect(markup).toContain('type="button"');
    expect(nextBlockPreviewInstance(4)).toBe(5);
  });

  it("remounts the iframe for both a projected Block version and retry instance change", () => {
    expect(blockPreviewFrameKey("block-1", 2, 0)).not.toBe(blockPreviewFrameKey("block-1", 3, 0));
    expect(blockPreviewFrameKey("block-1", 3, 0)).not.toBe(blockPreviewFrameKey("block-1", 3, 1));
  });

  it("restarts the ready handshake after the lazy preview iframe loads", () => {
    const markAwaiting = vi.fn();
    const postMessage = vi.fn();

    notifyBlockPreviewFrameLoaded({ postMessage }, "https://public.taskedin.test", markAwaiting);

    expect(markAwaiting).toHaveBeenCalledOnce();
    expect(postMessage).toHaveBeenCalledWith(
      { type: "taskedin:preview-parent-ready" },
      "https://public.taskedin.test"
    );
  });

  it("posts the latest inherited Admin preference only after the frame is ready", () => {
    const postMessage = vi.fn();
    const target = { postMessage };
    const systemPayload = buildBlockThumbnailPayload(projectedBlock, "en", "system");
    const darkPayload = buildBlockThumbnailPayload(projectedBlock, "en", "dark");

    expect(
      postBlockPreviewPayloadIfReady(false, target, "https://public.taskedin.test", systemPayload)
    ).toBe(false);
    expect(postMessage).not.toHaveBeenCalled();

    expect(
      postBlockPreviewPayloadIfReady(true, target, "https://public.taskedin.test", systemPayload)
    ).toBe(true);
    expect(
      postBlockPreviewPayloadIfReady(true, target, "https://public.taskedin.test", darkPayload)
    ).toBe(true);
    expect(postMessage).toHaveBeenNthCalledWith(
      1,
      {
        payload: expect.objectContaining({ colorScheme: "system" }),
        type: "taskedin:page-preview"
      },
      "https://public.taskedin.test"
    );
    expect(postMessage).toHaveBeenNthCalledWith(
      2,
      { payload: expect.objectContaining({ colorScheme: "dark" }), type: "taskedin:page-preview" },
      "https://public.taskedin.test"
    );
  });

  it("reposts the current payload whenever a reloaded frame announces readiness", () => {
    const source = readFileSync(new URL("./block-preview-thumbnail.tsx", import.meta.url), "utf8");

    expect(source).toContain("onReady: postPayload");
  });
});
