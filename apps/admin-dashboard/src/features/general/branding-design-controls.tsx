"use client";

import { useId, useRef, useState } from "react";
import { Moon, Palette, RotateCcw, Sun, Type } from "lucide-react";
import { contrastRatio, type PublicThemeConfig } from "@taskedin/shared-types-validation";
import { Field, TextInput } from "../../components/ui";
import { BrandingTypeControls } from "./branding-type-controls";
import { BrandingColorPopover } from "./branding-color-popover";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { BrandingSnapshot } from "../../lib/types";
import {
  brandColors,
  resetBrandDesign,
  swatches,
  updateBrandColor,
  type ColorRole,
  type Scheme
} from "./branding-design";
import styles from "./general.module.css";
import design from "./branding-design.module.css";

interface Props {
  value: BrandingSnapshot;
  theme: PublicThemeConfig;
  scheme: Scheme;
  language: "ar" | "en";
  onLanguage: (language: "ar" | "en") => void;
  onScheme: (scheme: Scheme) => void;
  change: (value: BrandingSnapshot) => void;
}

export function ResetBrandGroup({
  label,
  onReset,
  disabled
}: Readonly<{ label: string; onReset: () => void; disabled?: boolean }>) {
  const { t } = useAdminI18n();
  const text = t("general.reset");
  return (
    <button
      type="button"
      className={design.reset}
      aria-label={text + " · " + label}
      onClick={onReset}
      disabled={disabled}
    >
      <RotateCcw size={14} aria-hidden />
      {text}
    </button>
  );
}

function PaletteEditor({ theme, value, change, scheme, onScheme }: Readonly<Props>) {
  const { t } = useAdminI18n();
  const [role, setRole] = useState<ColorRole>("primary");
  const popupId = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const colors = brandColors(theme, scheme);
  const overrides = scheme === "dark" ? theme.darkColors : theme.lightEffects;
  const canUnlink = overrides && Object.hasOwn(overrides, role);
  const lowContrast =
    [colors.surface, colors.canvas, colors.section].some(
      (surface) => contrastRatio(colors.textPrimary, surface) < 4.5
    ) || contrastRatio(colors.onBrand, colors.primary) < 4.5;
  return (
    <>
      <div className={design.group}>
        <div className={design.switch} role="group" aria-label={t("general.colorMode")}>
          {(["light", "dark"] as const).map((mode) => (
            <button
              type="button"
              key={mode}
              aria-pressed={scheme === mode}
              onClick={() => {
                if (mode === "light" && (role === "section" || role === "surfaceElevated"))
                  setRole("canvas");
                onScheme(mode);
              }}
            >
              {mode === "dark" ? <Moon size={15} aria-hidden /> : <Sun size={15} aria-hidden />}
              {t(`general.${mode}`)}
            </button>
          ))}
        </div>
        <ResetBrandGroup
          label={t(`general.${scheme}`)}
          onReset={() => change(resetBrandDesign(value, theme, scheme))}
        />
      </div>
      <div className={design.colors}>
        {swatches.map((roles) => (
          <div key={roles[0]} className={design.palette}>
            {roles.map((key) =>
              scheme === "light" && (key === "section" || key === "surfaceElevated") ? null : (
                <button
                  type="button"
                  key={key}
                  popoverTarget={popupId}
                  popoverTargetAction="show"
                  aria-haspopup="dialog"
                  onClick={(event) => {
                    anchor.current = event.currentTarget;
                    setRole(key);
                  }}
                >
                  <span style={{ backgroundColor: colors[key] }} />
                  <span>
                    {t(`general.color.${key}`)}
                    <bdi dir="ltr">{colors[key].toUpperCase()}</bdi>
                  </span>
                </button>
              )
            )}
          </div>
        ))}
      </div>
      <BrandingColorPopover
        id={popupId}
        anchor={anchor}
        name={t(`general.color.${role}`)}
        color={colors[role]}
        presets={theme.colorPresets ?? []}
        onPresets={(presets) => {
          const next = { ...theme };
          if (presets.length) next.colorPresets = presets;
          else delete next.colorPresets;
          change({ ...value, themeConfig: next });
        }}
        onChange={(color) => change(updateBrandColor(value, theme, scheme, role, color))}
      >
        {canUnlink ? (
          <button
            type="button"
            className={design.reset}
            onClick={() => {
              const remaining = { ...overrides };
              Reflect.deleteProperty(remaining, role);
              const next = { ...theme };
              const key = scheme === "dark" ? "darkColors" : "lightEffects";
              if (Object.keys(remaining).length) next[key] = remaining;
              else delete next[key];
              change({ ...value, themeConfig: next });
            }}
          >
            {t("general.autoColor")}
          </button>
        ) : null}
      </BrandingColorPopover>
      {lowContrast && (
        <p className="notice" role="status">
          {t("general.brandContrast")}
        </p>
      )}
    </>
  );
}

export function BrandingDesignControls(props: Readonly<Props>) {
  const { t } = useAdminI18n();
  const { value, theme, change, language, onLanguage } = props;
  const update = (patch: Partial<PublicThemeConfig>, legacy: Partial<BrandingSnapshot> = {}) =>
    change({ ...value, ...legacy, themeConfig: { ...theme, ...patch } });

  return (
    <section className={styles.panel}>
      <div className={design.group}>
        <h3>
          <Palette size={18} aria-hidden />
          {t("general.design")}
        </h3>
        <ResetBrandGroup
          label={t("general.design")}
          onReset={() => change(resetBrandDesign(value, theme, "all"))}
        />
      </div>
      <p>{t("general.brandScope")}</p>
      <PaletteEditor {...props} />
      <Field label={t("general.buttonRadius")}>
        <TextInput
          type="number"
          min={0}
          max={64}
          step={1}
          value={theme.radii.control}
          onChange={(event) => {
            const radius = Number(event.target.value);
            if (radius >= 0 && radius <= 64)
              update(
                { radii: { ...theme.radii, control: radius } },
                { buttonRadius: radius + "px" }
              );
          }}
        />
      </Field>
      <div className={design.group}>
        <h3>
          <Type size={18} aria-hidden />
          {t("general.typeScale")}
        </h3>
        <ResetBrandGroup
          label={t("general.typeScale")}
          onReset={() => change(resetBrandDesign(value, theme, "type", language))}
        />
      </div>
      <BrandingTypeControls
        theme={theme}
        language={language}
        onLanguage={onLanguage}
        update={update}
      />
    </section>
  );
}
