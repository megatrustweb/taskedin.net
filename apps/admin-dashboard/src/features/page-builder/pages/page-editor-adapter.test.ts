import { describe, expect, it } from "vitest";

import { pageImages } from "../../../components/pages/page-images";
import type { CmsPage, CmsPageSection, MediaFile } from "../../../lib/types";
import {
  mergeCompositionOwner,
  isCompositionConflict,
  pageMetadataPayload,
  pageFormInitial,
  pageCreatePayload,
  pageSectionAddInput,
  pageSectionSaveInput,
  pageSectionVersionInput
} from "./page-editor-adapter";

const page = {
  id: "page-1",
  titleAr: "العنوان",
  titleEn: "Title",
  slugAr: "العنوان",
  slugEn: "title",
  purpose: "STANDARD",
  sourceTemplateId: "template-1",
  compositionMode: "TEMPLATE",
  version: 4,
  status: "DRAFT",
  indexable: true,
  ordering: 0,
  createdAt: "2026-08-28T08:00:00.000Z",
  updatedAt: "2026-08-28T08:00:00.000Z"
} satisfies CmsPage;

const section = {
  id: "section-1",
  pageId: page.id,
  rendererDefinitionId: "renderer-1",
  blockDefinitionId: "block-1",
  contentAr: { title: "عنوان" },
  contentEn: { title: "Title" },
  config: {},
  ordering: 0,
  status: "ACTIVE",
  version: 2
} satisfies CmsPageSection;

describe("Page editor adapter", () => {
  it("defaults each image independently and preserves separate selections on reload", () => {
    const logo = {
      id: "mark",
      category: "IMAGE",
      mimeType: "image/png",
      fileName: "f58c26068f9f95d335bbd7d6b31b7e060fbb3509554ba6ee637d91619d1a8139.png"
    } as MediaFile;
    const base = pageFormInitial(page);
    const initial = pageImages(base, [logo]);
    expect(initial.selectedImage).toBe(logo);
    expect(pageCreatePayload(initial.displayForm)).toMatchObject({
      seo: { imageMediaId: "mark" },
      openGraph: { imageMediaId: "mark" }
    });
    expect(base.seo.imageMediaId).toBeUndefined();
    const saved = pageFormInitial({
      ...page,
      seoJson: { imageMediaId: "cover" },
      ogJson: { imageMediaId: "share" }
    });
    const choice = { ...logo, id: "cover" };
    const result = pageImages(saved, [logo], choice);
    expect(result.selectedImage).toBe(choice);
    expect(pageMetadataPayload(result.displayForm, 4)).toMatchObject({
      seo: { imageMediaId: "cover" },
      openGraph: { imageMediaId: "share" }
    });
  });
  it("builds minimal versioned Add and structural inputs", () => {
    expect(pageSectionAddInput("block-2", 4)).toEqual({
      blockDefinitionId: "block-2",
      expectedOwnerVersion: 4
    });
    expect(pageSectionVersionInput(page, section)).toEqual({
      expectedOwnerVersion: 4,
      expectedSectionVersion: 2
    });
  });

  it("builds a content-only section save that does not change composition mode", () => {
    expect(
      pageSectionSaveInput(page, section, {
        contentAr: { title: "جديد" },
        contentEn: { title: "New" },
        config: { alignment: "center" },
        status: "ACTIVE"
      })
    ).toEqual({
      contentAr: { title: "جديد" },
      contentEn: { title: "New" },
      config: { alignment: "center" },
      expectedOwnerVersion: 4,
      expectedVersion: 2
    });
  });

  it("replaces local owner state with backend structural mode and version", () => {
    expect(
      mergeCompositionOwner(page, {
        page: {
          id: page.id,
          sourceTemplateId: page.sourceTemplateId,
          sourceTemplateRevision: 1,
          purpose: "STANDARD",
          compositionMode: "CUSTOM",
          version: 5
        }
      })
    ).toMatchObject({ compositionMode: "CUSTOM", version: 5 });
  });

  it("recognizes recoverable optimistic composition conflicts", () => {
    expect(isCompositionConflict({ status: 409, body: { code: "COMPOSITION_CONFLICT" } })).toBe(
      true
    );
    expect(isCompositionConflict({ status: 409, body: { code: "OTHER_CONFLICT" } })).toBe(false);
  });

  it("creates ordinary metadata payloads without Template or source lineage mutation", () => {
    const payload = pageMetadataPayload(
      {
        titleAr: "العنوان",
        titleEn: "Title",
        slugAr: "العنوان",
        slugEn: "title",
        templateId: "different-template",
        parentId: undefined,
        seo: {
          metaTitleAr: "",
          metaTitleEn: "",
          metaDescriptionAr: "",
          metaDescriptionEn: "",
          focusKeyphraseAr: "",
          focusKeyphraseEn: ""
        },
        openGraph: {
          titleAr: "",
          titleEn: "",
          descriptionAr: "",
          descriptionEn: "",
          imageMediaId: ""
        },
        canonicalUrlAr: "",
        canonicalUrlEn: "",
        indexable: true
      },
      4
    );

    expect(payload).not.toHaveProperty("templateId");
    expect(payload).not.toHaveProperty("sourceTemplateId");
    expect(payload).toMatchObject({ expectedVersion: 4, titleEn: "Title" });
  });
});
