/** Omitted labels retain their original block defaults. An authored empty label hides just the heading. */
export function pricingPlanLabels(
  surface: "home" | "pricing",
  language: "ar" | "en",
  content: Readonly<Record<string, unknown>> = {}
) {
  const ar = language === "ar";
  const label = (key: string, fallback: string) => {
    const value = content[key];
    return typeof value === "string" ? value.trim() : fallback;
  };
  return {
    featuresLabel: label(
      "featuresLabel",
      surface === "home"
        ? ar
          ? "المميزات المشمولة"
          : "Included features"
        : ar
          ? "المميزات"
          : "Features"
    ),
    limitsLabel: label("limitsLabel", ar ? "حدود الباقة" : "Limits"),
    modulesLabel: label("modulesLabel", ar ? "الوحدات المشمولة" : "Included modules")
  };
}
