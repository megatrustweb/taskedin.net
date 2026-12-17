import { pagePurposeValues } from "@taskedin/shared-types-validation";

import type { CompositionOwner, CustomCodePreviewStates, SectionEditorSubject } from "./types";

// Block identities keep their original namespace when their names or categories change.
export function blockPreviewPurpose(key: string) {
  return pagePurposeValues.find((purpose) => key.startsWith(`${purpose.toLowerCase()}.`));
}

function previewContext(owner: CompositionOwner, sections: readonly SectionEditorSubject[]) {
  if (
    owner.purpose !== "BLOG_POST" ||
    owner.blogPost !== undefined ||
    !sections.length ||
    !sections.every(({ ownerKind }) => ownerKind === "block" || ownerKind === "template")
  ) {
    return owner;
  }

  // Only the preview payload gets example facets. They never enter the editable snapshot.
  const hero = sections.find(({ rendererKey }) => rendererKey === "inner_hero");
  const titleAr = hero?.contentAr.title;
  const titleEn = hero?.contentEn.title;
  return {
    ...owner,
    titleAr: typeof titleAr === "string" && titleAr.trim() ? titleAr : "عنوان المقال",
    titleEn: typeof titleEn === "string" && titleEn.trim() ? titleEn : "Article title",
    blogPost: {
      pageId: owner.id,
      readingTimeMinutesAr: 5,
      readingTimeMinutesEn: 5,
      category: {
        nameAr: "تصنيف تجريبي",
        nameEn: "Sample category",
        slugAr: "تصنيف-تجريبي",
        slugEn: "sample-category"
      },
      tags: [
        {
          tag: {
            nameAr: "وسم تجريبي",
            nameEn: "Sample tag",
            slugAr: "وسم-تجريبي",
            slugEn: "sample-tag"
          }
        }
      ]
    }
  };
}

export function toPreviewPage(
  owner: CompositionOwner,
  sections: readonly SectionEditorSubject[],
  customCodePreview: CustomCodePreviewStates = {}
) {
  return {
    ...previewContext(owner, sections),
    widgets: sections.map((section, ordering) => {
      const preview =
        section.rendererKey === "custom_code" ? customCodePreview[section.id] : undefined;
      return {
        id: section.id,
        pageId: section.ownerId,
        widgetDefinitionId: section.rendererDefinitionId,
        blockDefinitionId: section.blockDefinitionId,
        contentAr: section.contentAr,
        contentEn: section.contentEn,
        config: section.config,
        ordering,
        status: section.status,
        version: section.version,
        widgetDefinition: {
          id: section.rendererDefinitionId,
          key: section.rendererKey,
          nameAr: section.blockNameAr,
          nameEn: section.blockNameEn,
          category: section.category,
          schema: section.rendererSchema ?? {}
        },
        ...(preview ? { customCodePreview: preview } : {})
      };
    })
  };
}
