export interface PageSeoValue {
  imageMediaId?: string;
  metaTitleAr: string;
  metaTitleEn: string;
  metaDescriptionAr: string;
  metaDescriptionEn: string;
  focusKeyphraseAr: string;
  focusKeyphraseEn: string;
}

export interface PageOpenGraphValue {
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  imageMediaId: string;
}

export interface PageFormValue {
  titleAr: string;
  titleEn: string;
  slugAr: string;
  slugEn: string;
  templateId: string;
  parentId?: string;
  status?: string;
  seo: PageSeoValue;
  openGraph: PageOpenGraphValue;
  canonicalUrlAr: string;
  canonicalUrlEn: string;
  indexable: boolean;
}

export interface PageFormManualState {
  slugAr: boolean;
  slugEn: boolean;
  canonicalAr: boolean;
  canonicalEn: boolean;
  ogTitleAr: boolean;
  ogTitleEn: boolean;
  ogDescriptionAr: boolean;
  ogDescriptionEn: boolean;
}

export type PageFormChange = (update: (current: PageFormValue) => PageFormValue) => void;

export const emptySeo: PageSeoValue = {
  metaTitleAr: "",
  metaTitleEn: "",
  metaDescriptionAr: "",
  metaDescriptionEn: "",
  focusKeyphraseAr: "",
  focusKeyphraseEn: ""
};

export const emptyOpenGraph: PageOpenGraphValue = {
  titleAr: "",
  titleEn: "",
  descriptionAr: "",
  descriptionEn: "",
  imageMediaId: ""
};
// Reverting a title, slug or SEO field must also undo its automatic suggestions.
// Keep manual overrides and preserve the stored representation of empty fields.
export function restoreDerivedMetadata(
  next: PageFormValue,
  saved: PageFormValue,
  manual: Partial<PageFormManualState>
) {
  const result = { ...next, openGraph: { ...next.openGraph } };
  for (const suffix of ["Ar", "En"] as const) {
    const slug = `slug${suffix}` as const;
    const canonical = `canonicalUrl${suffix}` as const;
    const title = `title${suffix}` as const;
    const seoTitle = `metaTitle${suffix}` as const;
    const description = `description${suffix}` as const;
    const seoDescription = `metaDescription${suffix}` as const;
    if (
      !manual[`canonical${suffix}`] &&
      next[slug] === saved[slug] &&
      (next.parentId ?? "") === (saved.parentId ?? "")
    )
      result[canonical] = saved[canonical];
    if (
      !manual[`ogTitle${suffix}`] &&
      next[title] === saved[title] &&
      next.seo[seoTitle] === saved.seo[seoTitle]
    )
      result.openGraph[title] = saved.openGraph[title];
    if (!manual[`ogDescription${suffix}`] && next.seo[seoDescription] === saved.seo[seoDescription])
      result.openGraph[description] = saved.openGraph[description];
  }
  return result;
}
