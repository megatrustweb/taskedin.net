import { pricingPlanLabels } from "@taskedin/shared-types-validation";

import { bilingualText } from "./base-fields";

export function pricingLabelFields(surface: "home" | "pricing") {
  const ar = pricingPlanLabels(surface, "ar");
  const en = pricingPlanLabels(surface, "en");
  const field = (key: keyof typeof en, label: string) => ({
    ...bilingualText(key, label),
    localizedDefault: { ar: ar[key], en: en[key] }
  });
  return [
    field("featuresLabel", surface === "home" ? "Included-features label" : "Features label"),
    field("limitsLabel", "Limits label"),
    field("modulesLabel", "Modules label")
  ];
}
