import type { CmsPage } from "../../lib/types";
import { formatAdminDomainLabel, type AdminDomainLabel } from "../../i18n/domain-labels";
import { localizeAdminError } from "../../i18n/admin-errors";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import type { AdminTranslator } from "../../i18n/translator";
import type { BlockSummary, PageBuilderStatus, PagePurpose, TemplateSummary } from "./types";
import type {
  BlockOption,
  CompositionOwner,
  SectionEditorSubject
} from "./composition-editor/types";

type LocalizedIdentity = Readonly<{ nameAr: string; nameEn: string }>;
type LocalizedTitle = Readonly<{ titleAr: string; titleEn: string }>;

export function localizedIdentityName(value: LocalizedIdentity, locale: AdminTranslator["locale"]) {
  return locale === "ar" ? value.nameAr || value.nameEn : value.nameEn || value.nameAr;
}

export function secondaryIdentityName(value: LocalizedIdentity, locale: AdminTranslator["locale"]) {
  return locale === "ar" ? value.nameEn : value.nameAr;
}

export function localizedTitle(value: LocalizedTitle, locale: AdminTranslator["locale"]) {
  return locale === "ar" ? value.titleAr || value.titleEn : value.titleEn || value.titleAr;
}

export function secondaryTitle(value: LocalizedTitle, locale: AdminTranslator["locale"]) {
  return locale === "ar" ? value.titleEn : value.titleAr;
}

export function localizedBlockName(
  value:
    | Pick<BlockSummary | BlockOption, "nameAr" | "nameEn">
    | Pick<SectionEditorSubject, "blockNameAr" | "blockNameEn">,
  locale: AdminTranslator["locale"]
) {
  if ("blockNameAr" in value) {
    return localizedIdentityName({ nameAr: value.blockNameAr, nameEn: value.blockNameEn }, locale);
  }
  return localizedIdentityName(value, locale);
}

export function localizedTemplateName(
  value: Pick<TemplateSummary, "nameAr" | "nameEn">,
  locale: AdminTranslator["locale"]
) {
  return localizedIdentityName(value, locale);
}

export function localizedPageTitle(
  value: Pick<CmsPage, "titleAr" | "titleEn">,
  locale: AdminTranslator["locale"]
) {
  return localizedTitle(value, locale);
}

export function localizedOwnerName(owner: CompositionOwner, locale: AdminTranslator["locale"]) {
  const templateName = locale === "ar" ? owner.templateNameAr : owner.templateNameEn;
  return templateName || localizedTitle(owner, locale);
}

export function pageBuilderStatusLabel(
  status: PageBuilderStatus | CmsPage["status"],
  translator: Pick<AdminTranslator, "t">
) {
  return formatAdminDomainLabel(`status.${status}` as AdminDomainLabel, translator);
}

export function pagePurposeLabel(purpose: PagePurpose, translator: Pick<AdminTranslator, "t">) {
  return formatAdminDomainLabel(`pagePurpose.${purpose}` as AdminDomainLabel, translator);
}

export function templateKindLabel(isSystem: boolean, translator: Pick<AdminTranslator, "t">) {
  return formatAdminDomainLabel(
    `templateKind.${isSystem ? "SYSTEM" : "CUSTOM"}` as AdminDomainLabel,
    translator
  );
}

export function pageBuilderError(
  error: unknown,
  translator: AdminTranslator,
  fallbackKey: AdminMessageKey
) {
  return localizeAdminError(error, translator, fallbackKey);
}

export function localizedPagePath(
  page: {
    slugAr?: string;
    slugEn?: string;
    parent?: { slugAr: string; slugEn: string } | null;
  },
  locale: AdminTranslator["locale"]
) {
  const parentSlug = locale === "ar" ? page.parent?.slugAr : page.parent?.slugEn;
  const slug = locale === "ar" ? page.slugAr : page.slugEn;
  const segments = [parentSlug, slug].filter(Boolean);
  return segments.length ? `/${segments.join("/")}` : "";
}
