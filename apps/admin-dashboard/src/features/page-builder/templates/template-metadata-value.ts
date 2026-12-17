import type { PagePurpose } from "../types";

export interface TemplateMetadataValue {
  key: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  purpose: PagePurpose;
}

export function templateMetadataBaseline(
  initial?: Partial<TemplateMetadataValue>
): TemplateMetadataValue {
  return {
    key: initial?.key ?? "",
    nameAr: initial?.nameAr ?? "",
    nameEn: initial?.nameEn ?? "",
    descriptionAr: initial?.descriptionAr ?? "",
    descriptionEn: initial?.descriptionEn ?? "",
    purpose: initial?.purpose ?? "STANDARD"
  };
}
