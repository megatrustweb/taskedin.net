"use client";

import { sectionColorPresets } from "@taskedin/shared-types-validation/section-background";
import { ChevronDown, RotateCcw } from "lucide-react";
import { useId, useMemo, useRef, type ReactNode } from "react";
import { BrandingColorPopover } from "../../../features/general/branding-color-popover";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useBranding } from "../../shell/branding-context";
import { parseHex } from "./background-state";
import styles from "./color-input.module.css";

const empty: readonly string[] = [];

export function inspectorPresets(theme: unknown, presets: readonly string[]) {
  const saved =
    theme &&
    typeof theme === "object" &&
    "colorPresets" in theme &&
    Array.isArray(theme.colorPresets)
      ? theme.colorPresets.slice(0, 24)
      : [];
  const values = [...presets, ...saved, ...sectionColorPresets];
  return Array.from(
    new Set(
      values.flatMap((value) => {
        const color = typeof value === "string" && parseHex(value);
        return color ? [color] : [];
      })
    )
  );
}

export function ColorInput({
  color,
  label,
  disabled,
  presets = empty,
  onChange,
  onReset,
  children
}: Readonly<{
  color: string;
  label?: string;
  disabled?: boolean;
  presets?: readonly string[];
  onChange: (value: string) => void;
  onReset?: () => void;
  children?: ReactNode;
}>) {
  const { t } = useOptionalAdminI18n();
  const theme = useBranding()?.themeConfig;
  const palette = useMemo(() => inspectorPresets(theme, presets), [theme, presets]);
  const id = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const hex = parseHex(color) ?? sectionColorPresets[0];
  const name = label || t("background.color");
  const hint = t(palette.includes(hex) ? "background.preset" : "background.custom");
  return (
    <div className={styles.picker}>
      <button
        ref={anchor}
        type="button"
        aria-haspopup="dialog"
        aria-label={name + " · " + hex.toUpperCase()}
        disabled={disabled}
        popoverTarget={id}
        data-color-picker=""
        title={hint}
        className={styles.trigger}
      >
        <span className={styles.swatch} style={{ backgroundColor: hex }} />
        <span className={styles.caption}>
          <strong>{name}</strong>
          <bdi dir="ltr">{hex.toUpperCase()}</bdi>
        </span>
        <ChevronDown aria-hidden size={16} />
      </button>
      {onReset && (
        <button
          className={styles.reset}
          aria-label={t("widgets.icons.reset") + " · " + name}
          type="button"
          disabled={disabled}
          onClick={onReset}
        >
          <RotateCcw aria-hidden size={15} />
        </button>
      )}
      <BrandingColorPopover
        id={id}
        anchor={anchor}
        name={name}
        color={hex}
        presets={palette}
        onChange={onChange}
      >
        {children}
      </BrandingColorPopover>
    </div>
  );
}
