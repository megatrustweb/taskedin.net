import { useEffect, useMemo, useState } from "react";
import {
  publicFeatureCategorySchema,
  type PublicFeatureCategory,
  type PublicMedia
} from "@taskedin/shared-types-validation";
import { useOptionalAdminApi } from "../../../lib/auth-context";
import type { FeatureCategory } from "../../../lib/types";
import type { SectionEditorSubject } from "./types";

export function referencedCategoryIds(sections: readonly SectionEditorSubject[]) {
  const ids = new Set<string>();
  for (const section of sections) {
    const key =
      section.rendererKey === "cards_grid"
        ? "cards_grid"
        : section.rendererKey === "feature_listing"
          ? "featureHighlights"
          : undefined;
    if (!key) continue;
    for (const content of [section.contentAr, section.contentEn]) {
      const cards = content[key];
      if (!Array.isArray(cards)) continue;
      for (const item of cards) {
        if (
          item &&
          typeof item === "object" &&
          "featureCategoryId" in item &&
          typeof item.featureCategoryId === "string" &&
          item.featureCategoryId
        )
          ids.add(item.featureCategoryId);
      }
    }
  }
  return ids;
}

// Only the public fields and artwork of referenced categories may cross the preview bridge.
// Unsaved cards can refer to categories with no published members yet.
export function previewCategories(ids: Set<string>, rows: readonly FeatureCategory[]) {
  const categories: PublicFeatureCategory[] = [];
  const media = new Map<string, PublicMedia>();
  for (const row of rows) {
    if (!ids.has(row.id)) continue;
    const {
      id,
      nameAr,
      nameEn,
      slugAr,
      slugEn,
      descriptionAr,
      descriptionEn,
      iconKey,
      iconMediaId,
      imageMediaId
    } = row;
    const result = publicFeatureCategorySchema.safeParse({
      id,
      nameAr,
      nameEn,
      slugAr,
      slugEn,
      descriptionAr,
      descriptionEn,
      iconKey,
      iconMediaId,
      imageMediaId
    });
    if (!result.success) continue;
    categories.push(result.data);
    for (const item of row.previewMedia ?? []) {
      if (item.id === iconMediaId || item.id === imageMediaId) media.set(item.id, item);
    }
  }
  return { categories, media: [...media.values()] };
}

export function useCategoryPreview(
  sections: readonly SectionEditorSubject[],
  ownerId: string,
  revision: number
) {
  const api = useOptionalAdminApi();
  const ids = useMemo(() => referencedCategoryIds(sections), [sections]);
  const key = ids.size ? `${ownerId}:${revision}` : "";
  const [source, setSource] = useState<{ key: string; rows: FeatureCategory[] }>();
  useEffect(() => {
    if (!key || !api) return;
    let current = true;
    void api.featureCategories().then(
      (rows) => {
        if (current) setSource({ key, rows });
      },
      () => {
        // The frame retains its public data when the user lacks features.read.
        if (current) setSource(undefined);
      }
    );
    return () => {
      current = false;
    };
  }, [api, key]);
  return useMemo(
    () => (key && source?.key === key ? previewCategories(ids, source.rows) : undefined),
    [ids, key, source]
  );
}
