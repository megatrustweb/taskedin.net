import { useId, useState } from "react";
import { sectionColorPresets } from "@taskedin/shared-types-validation/section-background";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { GlobalTooltip } from "../../global-tooltip";
import { TextInput } from "../../ui";
import { parseHex } from "./background-state";
import styles from "./background.module.css";

export function ColorControls({
  color,
  label,
  disabled,
  presets = sectionColorPresets,
  onChange
}: Readonly<{
  color: string;
  label?: string;
  disabled?: boolean;
  presets?: readonly string[];
  onChange: (value: string) => void;
}>) {
  const { t } = useOptionalAdminI18n();
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && !parseHex(draft);
  const preset = presets.some((value) => value.toLowerCase() === color.toLowerCase());
  const errorId = useId();
  return (
    <div className={styles.color}>
      {label ? <strong>{label}</strong> : null}
      <div className={styles.colorRow}>
        <TextInput
          aria-label={label ?? t("background.color")}
          disabled={disabled}
          type="color"
          value={color}
          onChange={(event) => {
            const next = parseHex(event.currentTarget.value);
            if (next) onChange(next);
          }}
        />
        <TextInput
          aria-label={label ? `${label} · ${t("background.hex")}` : t("background.hex")}
          disabled={disabled}
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          value={draft ?? color.toUpperCase()}
          onChange={(event) => {
            const value = event.currentTarget.value;
            setDraft(value);
            const next = parseHex(value);
            if (next) onChange(next);
          }}
          onBlur={() => setDraft(null)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
        />
        <span>{t(preset ? "background.preset" : "background.custom")}</span>
      </div>
      {invalid ? (
        <small id={errorId} className="field-error">
          {t("background.invalid")}
        </small>
      ) : null}
      <div role="group" className={styles.swatches} aria-label={t("background.swatches")}>
        {presets.map((hex) => (
          <GlobalTooltip content={hex.toUpperCase()} key={hex}>
            <button
              type="button"
              aria-pressed={hex.toLowerCase() === color.toLowerCase()}
              disabled={disabled}
              aria-label={t("background.swatch", { color: hex.toUpperCase() })}
              className={styles.swatch}
              onClick={() => onChange(hex)}
            >
              <span style={{ backgroundColor: hex }} />
            </button>
          </GlobalTooltip>
        ))}
      </div>
    </div>
  );
}
