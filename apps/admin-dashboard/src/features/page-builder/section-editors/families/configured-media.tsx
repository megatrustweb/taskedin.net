import { MediaPicker } from "../../../../components/media/media-picker";
import { CompositionImagePicker } from "../../composition-editor/composition-image-picker";
import type { WidgetEditorValue } from "../types";

export function ConfiguredMedia({
  fieldKey,
  label,
  value,
  onChange
}: Readonly<{
  fieldKey: string;
  label: string;
  value: WidgetEditorValue;
  onChange: (value: WidgetEditorValue) => void;
}>) {
  const { presentation } = value.config;
  const { preset, widgetKey } =
    presentation && typeof presentation === "object" && !Array.isArray(presentation)
      ? presentation
      : {};
  const Picker =
    [
      "featuresIndexHero",
      "blogsIndexHero",
      "contactHero",
      "onboardingHero",
      "homeHeroV2",
      "mobileShowcase",
      "storeDownload",
      "mediaSplit",
      "integrationsOrbit",
      "editorialFeature"
    ].includes(String(preset)) ||
    (widgetKey === "company_profile_download" && fieldKey === "backgroundMediaId")
      ? CompositionImagePicker
      : MediaPicker;
  if (fieldKey === "pdfMediaId") {
    const selected = value.config.pdfMediaId;
    return (
      <MediaPicker
        allowedCategories={["PDF", "COMPANY_PROFILE"]}
        label={label}
        value={typeof selected === "string" ? selected : ""}
        onChange={(pdfMediaId) => onChange({ ...value, config: { ...value.config, pdfMediaId } })}
      />
    );
  }
  // Read and update the same key the public renderer prefers. Clearing a field
  // also clears its alias so the old fallback cannot unexpectedly reappear.
  const aliases = mediaKeys(preset, fieldKey);
  const key = aliases.find((key) => value.config[key]) ?? fieldKey;
  const selected = value.config[key];
  return (
    <Picker
      recommendedSize={mediaSize(String(preset), fieldKey)}
      label={label}
      value={typeof selected === "string" ? selected : ""}
      onChange={(mediaId) => {
        const config = { ...value.config, [key]: mediaId };
        if (!mediaId) for (const alias of aliases) delete config[alias];
        onChange({ ...value, config });
      }}
    />
  );
}

function mediaKeys(preset: unknown, fieldKey: string): string[] {
  if (preset === "homeHeroV2" && fieldKey === "desktopMediaId")
    return ["desktopMediaId", "mediaId"];
  if (fieldKey !== "mediaId") return [];
  if (preset === "blogsIndexHero" || preset === "onboardingHero")
    return ["backgroundMediaId", "mediaId"];
  if (preset === "contactHero") return ["mediaId", "backgroundMediaId"];
  if (preset === "mobileShowcase" || preset === "storeDownload") return ["mediaId", "imageMediaId"];
  return [];
}
function mediaSize(preset: string, key: string) {
  if (/badge|storeButton/i.test(key)) return "480 × 144";
  if (/icon/i.test(key)) return "96 × 96";
  if (/logo|qr/i.test(key)) return "512 × 512";
  if (/mobile|phone/i.test(key) || ["storeDownload", "mobileShowcase"].includes(preset))
    return "720 × 1440";
  if (/background/i.test(key) || /Hero/i.test(preset)) return "1920 × 1080";
  if (["mediaSplit", "editorialFeature"].includes(preset)) return "1200 × 1200";
  return undefined;
}
