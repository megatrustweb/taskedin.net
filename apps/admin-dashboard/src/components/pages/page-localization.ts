import type { PagePurpose, TemplateSummary } from "../../features/page-builder/types";
import type { AdminLocale } from "../../i18n/admin-locale";
import { formatAdminDomainLabel, type AdminDomainLabel } from "../../i18n/domain-labels";
import type { AdminTranslator } from "../../i18n/translator";
import type { PageStatus } from "../../lib/types";

interface BilingualValue {
  ar?: string | null;
  en?: string | null;
}

export function localizedPageValue(locale: AdminLocale, value: BilingualValue, fallback: string) {
  const preferred = locale === "ar" ? value.ar : value.en;
  const secondary = locale === "ar" ? value.en : value.ar;
  return preferred?.trim() || secondary?.trim() || fallback;
}

export function localizedTemplateName(
  locale: AdminLocale,
  template: Pick<TemplateSummary, "nameAr" | "nameEn">,
  fallback: string
) {
  return localizedPageValue(locale, { ar: template.nameAr, en: template.nameEn }, fallback);
}

export function localizedTemplateSelectionLabel(
  template: TemplateSummary,
  translator: AdminTranslator
) {
  const name = localizedTemplateName(
    translator.locale,
    template,
    translator.t("pages.form.template.unavailable")
  );
  return `${name} · ${translator.plural("pages.template.sectionCount", template.sectionCount)}`;
}

export function localizedPageStatus(status: PageStatus, translator: AdminTranslator) {
  return formatAdminDomainLabel(`status.${status}` as AdminDomainLabel, translator);
}

export function localizedPagePurpose(purpose: PagePurpose, translator: AdminTranslator) {
  return formatAdminDomainLabel(`pagePurpose.${purpose}` as AdminDomainLabel, translator);
}
