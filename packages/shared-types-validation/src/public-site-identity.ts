type BrandNames = Readonly<{ brandNameAr?: string | null; brandNameEn?: string | null }>;

export const TASKEDIN_NAME_AR = "تاسكدين";
export const TASKEDIN_NAME_EN = "Taskedin";
export const TASKEDIN_SITE_NAME = `${TASKEDIN_NAME_AR} - ${TASKEDIN_NAME_EN}.`;
export const TASKEDIN_TITLE_TEMPLATE = `%s | ${TASKEDIN_SITE_NAME}`;

function safeBrandName(value: string | null | undefined, fallback: string) {
  const normalized = value?.trim();
  return normalized && normalized.length <= 100 ? normalized : fallback;
}

export function taskedinBrandNames(branding?: BrandNames | null) {
  const configuredArabicName = safeBrandName(branding?.brandNameAr, TASKEDIN_NAME_AR);

  return {
    ar: /[\u0600-\u06ff]/u.test(configuredArabicName) ? configuredArabicName : TASKEDIN_NAME_AR,
    en: safeBrandName(branding?.brandNameEn, TASKEDIN_NAME_EN)
  };
}

export function taskedinSiteName(branding?: BrandNames | null) {
  const names = taskedinBrandNames(branding);
  return `${names.ar} - ${names.en}.`;
}
