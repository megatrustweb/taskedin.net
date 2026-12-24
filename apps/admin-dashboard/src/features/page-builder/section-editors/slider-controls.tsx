import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { ConfiguredField } from "./families/base-fields";
import { issueMessage } from "./issue-fields";
import { isSliderPreset, sliderFields, sliderFlags, sliderKeys } from "./slider-fields";
import type { WidgetEditorProps } from "./types";
import styles from "./slider-controls.module.css";

export function SliderControls({
  preset,
  value,
  onChange,
  issues
}: Pick<WidgetEditorProps, "value" | "onChange" | "issues"> & { preset: string }) {
  const { t } = useOptionalAdminI18n();
  if (!isSliderPreset(preset)) return null;
  const interval = sliderFields(preset).find((field) => field.kind === "number")!;
  return (
    <fieldset className={styles.settings}>
      <legend>{t("widgets.slider.playback")}</legend>
      <div className={styles.options}>
        {sliderKeys.map((key) => {
          const error = issueMessage(issues ?? [], "config." + key);
          const saved = value.config[key];
          return (
            <label key={key}>
              <input
                id={"widget-" + key}
                name={key}
                type="checkbox"
                checked={typeof saved === "boolean" ? saved : sliderFlags[key]}
                aria-invalid={Boolean(error) || undefined}
                onChange={(event) =>
                  onChange({
                    ...value,
                    config: { ...value.config, [key]: event.currentTarget.checked }
                  })
                }
              />
              {t(`widgets.field.${key}`)}
              {error && <span className="field-error">{error}</span>}
            </label>
          );
        })}
      </div>
      <ConfiguredField field={interval} issues={issues} value={value} onChange={onChange} />
    </fieldset>
  );
}
