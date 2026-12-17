import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { WidgetEditorProps } from "../../features/page-builder/section-editors/registry";
import styles from "./split-style-controls.module.css";

export function SplitStyleControls({
  preset,
  value,
  onChange
}: Readonly<Pick<WidgetEditorProps, "value" | "onChange"> & { preset: string }>) {
  const { t } = useOptionalAdminI18n();
  const { presentation } = value.config;
  if (
    !["mediaSplit", "editorialFeature", "integrationsOrbit"].includes(preset) ||
    !presentation ||
    typeof presentation !== "object" ||
    Array.isArray(presentation)
  )
    return null;

  const setOption = (key: "swapSides" | "showHeadingUnderline", checked: boolean) => {
    onChange({
      ...value,
      config: { ...value.config, presentation: { ...presentation, [key]: checked } }
    });
  };
  return (
    <div className={styles.options}>
      <label>
        <input
          type="checkbox"
          checked={presentation.swapSides === true}
          onChange={(e) => setOption("swapSides", e.currentTarget.checked)}
        />
        {t("widgets.split.swap")}
      </label>
      <label>
        <input
          type="checkbox"
          checked={
            typeof presentation.showHeadingUnderline === "boolean"
              ? presentation.showHeadingUnderline
              : preset === "editorialFeature"
          }
          onChange={(e) => setOption("showHeadingUnderline", e.currentTarget.checked)}
        />
        {t("widgets.split.underline")}
      </label>
    </div>
  );
}
