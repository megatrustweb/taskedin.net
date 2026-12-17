import { useId, useState, type ReactNode } from "react";
import { sectionColorPresets } from "@taskedin/shared-types-validation/section-background";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { GlobalTooltip } from "../../global-tooltip";
import { TextInput } from "../../ui";
import { parseHex } from "./background-state";
import styles from "./background.module.css";

export function IconAction({
  label,
  disabled,
  children,
  onClick,
  action
}: Readonly<{
  action?: string;
  label: string;
  disabled?: boolean;
  children: ReactNode;
  onClick: () => void;
}>) {
  return (
    <GlobalTooltip content={label} disabled={disabled}>
      <button
        data-background-action={action}
        className="table-icon-action"
        aria-label={label}
        type="button"
        disabled={disabled}
        onClick={onClick}
      >
        {children}
      </button>
    </GlobalTooltip>
  );
}

export function ColorInput({
  color,
  onChange
}: Readonly<{
  color: string;
  onChange: (value: string) => void;
}>) {
  const { t } = useOptionalAdminI18n();
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && !parseHex(draft);
  const preset = sectionColorPresets.some((value) => value.toLowerCase() === color.toLowerCase());
  const errorId = useId();
  return (
    <div className={styles.color}>
      <div className={styles.colorRow}>
        <TextInput
          aria-label={t("background.color")}
          type="color"
          value={color}
          onChange={(event) => {
            const next = parseHex(event.currentTarget.value);
            if (next) onChange(next);
          }}
        />
        <TextInput
          aria-label={t("background.hex")}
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
        {sectionColorPresets.map((hex) => (
          <GlobalTooltip content={hex.toUpperCase()} key={hex}>
            <button
              type="button"
              aria-pressed={hex.toLowerCase() === color.toLowerCase()}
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

export function RangeInput({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  unit = "%"
}: Readonly<{
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  unit?: string;
}>) {
  const [draft, setDraft] = useState<string | null>(null);
  const id = useId();
  const emit = (text: string) => {
    if (text === "") return;
    const next = Number(text);
    if (Number.isInteger(next) && next >= min && next <= max) onChange(next);
  };
  const fixed = min === max;
  return (
    <div className={styles.range}>
      <label htmlFor={id}>{label}</label>
      <TextInput
        id={id}
        type="range"
        dir="ltr"
        min={min}
        max={max}
        value={value}
        step={1}
        aria-valuetext={String(value) + unit}
        disabled={fixed}
        onChange={(e) => emit(e.currentTarget.value)}
      />
      <span dir="ltr">
        <TextInput
          type="number"
          aria-label={label + " (" + unit + ")"}
          min={min}
          max={max}
          disabled={fixed}
          step={1}
          value={draft ?? value}
          onChange={(e) => {
            setDraft(e.currentTarget.value);
            emit(e.currentTarget.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
          onBlur={() => setDraft(null)}
        />
        {unit}
      </span>
    </div>
  );
}
