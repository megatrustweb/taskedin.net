import { getBlockMetadata } from "@taskedin/shared-types-validation";

// Existing installations keep their original developer-owned names in persisted
// block definitions. Retain the key, snapshots, and any separately edited names.
export function blockIdentityUpdate(value: unknown) {
  if (
    !value ||
    typeof value !== "object" ||
    !("key" in value && value.key === "feature_detail.problem_solved.featureDetailProblem") ||
    !("nameEn" in value && value.nameEn === "Five-Card Grid") ||
    !("nameAr" in value && value.nameAr === "شبكة خمس بطاقات")
  )
    return;
  const metadata = getBlockMetadata(value.key);
  if (!metadata) return;
  const { nameAr, nameEn, descriptionAr, descriptionEn } = metadata;
  return { nameAr, nameEn, ...("descriptionAr" in value ? { descriptionAr, descriptionEn } : {}) };
}
