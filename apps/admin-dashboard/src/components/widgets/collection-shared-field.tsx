import { CompositionImagePicker } from "../../features/page-builder/composition-editor/composition-image-picker";
import { localizedWidgetFieldLabel } from "../../features/page-builder/section-editors/widget-localization";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { JsonValue } from "../../lib/types";
import { BlockIconPicker } from "./block-icon-picker";
import { Field, SelectInput, TextInput } from "../ui";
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
const logoTones = [
  "purple",
  "teal",
  "blue",
  "rose",
  "green",
  "amber",
  "cyan",
  "navy",
  "coral",
  "violet"
] as const;

export function SharedEditorField({
  field,
  value,
  onChange
}: Readonly<{
  field: AboutSharedFieldConfig;
  value: JsonValue | undefined;
  onChange: (next: JsonValue) => void;
}>) {
  const translator = useOptionalAdminI18n();
  const { t } = translator;
  const label = localizedWidgetFieldLabel(field.key, field.label, translator);
  if (field.kind === "media") {
    return (
      <CompositionImagePicker
        label={label}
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
  const choices = logoTones.map((key) => [key, t(`widgets.home.tone.${key}`)] as const);
  const selected = typeof value === "string" ? value : "";
  return (
    <Field label={label}>
      <SelectInput value={selected} onChange={(event) => onChange(event.target.value)}>
        <option value="">{t("widgets.home.noSelection")}</option>
        {selected && !choices.some(([key]) => key === selected) ? (
          <option value={selected}>{selected}</option>
        ) : null}
        {choices.map(([key, title]) => (
          <option key={key} value={key}>
            {title}
          </option>
        ))}
      </SelectInput>
    </Field>
  );
}
