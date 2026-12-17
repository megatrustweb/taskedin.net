import type { FAQCategoryDto, OnboardingCategoryDto } from "./dto/content.dto.js";

// Preserve omitted translations on PATCH. A blank label clears an existing translation.
export function trimNullable(value: string | null | undefined): string | null | undefined {
  if (typeof value !== "string") return value;
  return value.trim() || null;
}

/** FAQ and Onboarding categories share the same editable fields and sorting semantics. */
export function categoryFields(dto: Partial<FAQCategoryDto | OnboardingCategoryDto>) {
  return {
    key: dto.key,
    nameAr: dto.nameAr?.trim(),
    nameEn: dto.nameEn?.trim(),
    ordering: dto.ordering,
    isActive: dto.isActive
  };
}
