import { validPricingOrder, validPricingText } from "./pricing-validation";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import type { PricingModule } from "../../lib/types";

export function moduleForm(item: PricingModule | undefined, ordering: number) {
  return {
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
  return null;
}

export function modulePayload(form: PricingModuleForm) {
  return {
    nameAr: form.name.ar.trim(),
    nameEn: form.name.en.trim(),
    tooltipAr: form.tooltip.ar.trim() || null,
    tooltipEn: form.tooltip.en.trim() || null,
    iconMediaId: form.iconMediaId || null,
    ordering: Number(form.ordering)
  };
}
