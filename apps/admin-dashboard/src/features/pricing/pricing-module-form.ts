import { isBlockIconKey } from "@taskedin/shared-types-validation/block-icons";
import { sanitizePublicHttpUrl } from "@taskedin/shared-types-validation";
import { validPricingOrder, validPricingText } from "./pricing-validation";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import type { PricingModule } from "../../lib/types";

export type LinkKind = "none" | "page" | "external";

export function moduleForm(item: PricingModule | undefined, ordering: number) {
  const linkKind: LinkKind = item?.linkPageId ? "page" : item?.linkUrl ? "external" : "none";
  return {
    iconKey: item?.iconKey ?? "",
    linkKind,
    linkPageId: item?.linkPageId ?? "",
    linkUrl: item?.linkUrl ?? "",
    name: { ar: item?.nameAr ?? "", en: item?.nameEn ?? "" },
    tooltip: { ar: item?.tooltipAr ?? "", en: item?.tooltipEn ?? "" },
    iconMediaId: item?.iconMediaId ?? "",
    ordering: String(item?.ordering ?? ordering)
  };
}

export type PricingModuleForm = ReturnType<typeof moduleForm>;

export function moduleValidationKey(form: PricingModuleForm): AdminMessageKey | null {
  if (!form.name.ar.trim() || !form.name.en.trim()) return "pricing.validation.module";
  if (!validPricingText(form.name, form.tooltip)) return "pricing.validation.malformed";
  if (!validPricingOrder(form.ordering)) return "pricing.validation.order";
  if (form.iconKey && !isBlockIconKey(form.iconKey)) return "pricing.validation.malformed";
  if (form.linkKind === "page" && !form.linkPageId.trim()) return "pricing.validation.link";
  if (form.linkKind === "external") {
    const url = form.linkUrl.trim();
    if (!sanitizePublicHttpUrl(url) || !/^https?:\/\/[^/?#@]+(?:[/?#]|$)/i.test(url))
      return "pricing.validation.link";
  }
  return null;
}

export function modulePayload(form: PricingModuleForm) {
  return {
    nameAr: form.name.ar.trim(),
    nameEn: form.name.en.trim(),
    tooltipAr: form.tooltip.ar.trim() || null,
    tooltipEn: form.tooltip.en.trim() || null,
    iconKey: form.iconKey || null,
    linkPageId: form.linkKind === "page" ? form.linkPageId.trim() : null,
    linkUrl: form.linkKind === "external" ? form.linkUrl.trim() : null,
    iconMediaId: form.iconMediaId || null,
    ordering: Number(form.ordering)
  };
}
