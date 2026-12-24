import { CompositionImagePicker } from "../../features/page-builder/composition-editor/composition-image-picker";
import { localizedWidgetFieldLabel } from "../../features/page-builder/section-editors/widget-localization";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { JsonValue } from "../../lib/types";
import { BlockIconPicker } from "./block-icon-picker";
import { Button, Field, TextInput } from "../ui";
import { ColorInput } from "./background/background-inputs";
import { colorTone, logoColors, toneColor } from "./home-tone-presets";
import type { AboutSharedFieldConfig } from "./about-widget-editor-config";

const logoIcons = [
  "aperture",
  "boxes",
  "circle",
  "cloud",
  "compass",
  "hexagon",
  "mountain",
  "orbit",
  "sparkles",
  "waves"
] as const;

export function SharedEditorField({
  field,
  mediaPath,
  recommendedSize,
  value,
  onChange
}: Readonly<{
  field: AboutSharedFieldConfig;
  mediaPath: readonly string[];
  recommendedSize?: string;
  value: JsonValue | undefined;
  onChange: (next: JsonValue) => void;
}>) {
  const translator = useOptionalAdminI18n();
  const { t } = translator;
  const label = localizedWidgetFieldLabel(field.key, field.label, translator);
  if (field.kind === "media" || field.kind === "speakerPhoto") {
    return (
      <CompositionImagePicker
        mediaPath={mediaPath}
        label={field.kind === "speakerPhoto" ? t("widgets.display.speakerPhoto") : label}
        recommendedSize={field.kind === "speakerPhoto" ? "320 × 320" : recommendedSize}
        onChange={onChange}
        value={typeof value === "string" ? value : ""}
      />
    );
  }
  if (field.kind === "metric") {
    return (
      <Field label={t("widgets.home.metricValue")}>
        <TextInput
          min={0}
          max={9999999}
          step={1}
          type="number"
          onChange={(event) => {
            const input = event.currentTarget;
            if (!input.value) onChange("");
            else if (input.validity.valid) onChange(input.valueAsNumber);
          }}
          value={typeof value === "number" || typeof value === "string" ? value : ""}
        />
      </Field>
    );
  }
  if (field.kind === "icon")
    return (
      <BlockIconPicker
        label={label}
        value={typeof value === "string" ? value : ""}
        onChange={onChange}
        onReset={() => onChange("badge-check")}
      />
    );
  if (field.kind === "logoIcon")
    return (
      <BlockIconPicker
        marquee
        label={label}
        value={typeof value === "string" ? value : ""}
        options={logoIcons.map((value) => ({ value, label: t(`widgets.home.icon.${value}`) }))}
        onChange={onChange}
        onReset={() => onChange("")}
      />
    );
  const selected = typeof value === "string" ? value : "";
  return (
    <div className="stack">
      <ColorInput
        color={toneColor(logoColors, selected)}
        label={label}
        presets={Object.values(logoColors)}
        onChange={(hex) => onChange(colorTone(logoColors, hex))}
      />
      <Button type="button" variant="secondary" disabled={!selected} onClick={() => onChange("")}>
        {t("widgets.home.noSelection")}
      </Button>
    </div>
  );
}
