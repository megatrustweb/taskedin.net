"use client";

import { useOptionalAdminI18n } from "../../../../i18n/admin-i18n-provider";

import type { CustomCodeFrame, CustomCodeWrite } from "@taskedin/shared-types-validation";
import type { ReactNode } from "react";

import { SelectInput } from "../../../../components/ui";
import {
  customCodeFrameOptions,
  updateCustomCodeFrame,
  type CustomCodeByteMeter,
  type CustomCodeByteMeters
} from "./custom-code-editor-state";
import styles from "./custom-code-editor.module.css";

export function CustomCodeAdvancedSettings({
  draft,
  meters,
  onChange
}: Readonly<{
  draft: CustomCodeWrite;
  meters: CustomCodeByteMeters;
  onChange: (draft: CustomCodeWrite) => void;
}>) {
  const { t } = useOptionalAdminI18n();
  return (
    <div className={styles.advancedSettings}>
      <strong>{t("customCode.frame")}</strong>
      <div className={styles.frameGrid}>
        <SelectField label={t("customCode.width")}>
          <SelectInput
            aria-label={t("customCode.width")}
            onChange={(event) =>
              onChange(
                updateCustomCodeFrame(
                  draft,
                  "layout",
                  event.target.value as CustomCodeFrame["layout"]
                )
              )
            }
            value={draft.config.frame.layout}
          >
            <option value="contained">{t("customCode.contained")}</option>
            <option value="full_bleed">{t("customCode.bleed")}</option>
          </SelectInput>
        </SelectField>
        <NumberSelect
          label={t("customCode.min")}
          onChange={(value) => onChange(updateCustomCodeFrame(draft, "minHeight", value))}
          options={customCodeFrameOptions.minHeight}
          value={draft.config.frame.minHeight}
        />
        <NumberSelect
          label={t("customCode.fallback")}
          onChange={(value) => onChange(updateCustomCodeFrame(draft, "fallbackHeight", value))}
          options={customCodeFrameOptions.fallbackHeight}
          value={draft.config.frame.fallbackHeight}
        />
        <NumberSelect
          label={t("customCode.max")}
          onChange={(value) => onChange(updateCustomCodeFrame(draft, "maxHeight", value))}
          options={customCodeFrameOptions.maxHeight}
          value={draft.config.frame.maxHeight}
        />
      </div>

      <section aria-label={t("customCode.limit")} className={styles.meters}>
        <strong>{t("customCode.utf")}</strong>
        <ByteMeter label={t("customCode.arabic")} meter={meters.htmlAr} />
        <ByteMeter label={t("customCode.english")} meter={meters.htmlEn} />
        <ByteMeter label={t("customCode.css")} meter={meters.css} />
        <ByteMeter label={t("customCode.js")} meter={meters.javascript} />
        <ByteMeter label={t("customCode.combined")} meter={meters.combined} />
      </section>
    </div>
  );
}

export function CustomCodeDiagnostics({ entries }: Readonly<{ entries: string[] }>) {
  const { t, number } = useOptionalAdminI18n();
  const bounded = entries.slice(0, 100).map((entry) => entry.slice(0, 4096));
  return (
    <section aria-label={t("customCode.preview")} className={styles.diagnostics}>
      <div>
        <strong>{t("customCode.diagnostics")}</strong>
        <span>{t("customCode.count", { count: number(bounded.length) })}</span>
      </div>
      {bounded.length > 0 ? (
        <ol>
          {bounded.map((entry, index) => (
            <li key={index}>
              <code>{entry}</code>
            </li>
          ))}
        </ol>
      ) : (
        <p>{t("customCode.none")}</p>
      )}
      {entries.length >= 100 ? (
        <p className={styles.truncatedNotice}>{t("customCode.truncated")}</p>
      ) : null}
    </section>
  );
}

export function CustomCodeSafetyGuidance() {
  const { t } = useOptionalAdminI18n();
  return (
    <aside className={styles.safetyGuidance}>
      <strong>{t("customCode.publish")}</strong>
      <ul>
        <li>{t("customCode.secret")}</li>
        <li>{t("customCode.sandbox")}</li>
        <li>{t("customCode.loops")}</li>
        <li>{t("customCode.native")}</li>
      </ul>
    </aside>
  );
}

function SelectField({ children, label }: Readonly<{ children: ReactNode; label: string }>) {
  return (
    <label className={styles.selectField}>
      <span>{label}</span>
      {children}
    </label>
  );
}

function NumberSelect<const Values extends readonly number[]>({
  label,
  onChange,
  options,
  value
}: Readonly<{
  label: string;
  onChange: (value: Values[number]) => void;
  options: Values;
  value: Values[number];
}>) {
  return (
    <SelectField label={label}>
      <SelectInput
        aria-label={label}
        onChange={(event) => onChange(Number(event.target.value) as Values[number])}
        value={value}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}px
          </option>
        ))}
      </SelectInput>
    </SelectField>
  );
}

function ByteMeter({ label, meter }: Readonly<{ label: string; meter: CustomCodeByteMeter }>) {
  const { t } = useOptionalAdminI18n();
  return (
    <div className={styles.meter} data-over-limit={meter.over || undefined}>
      <div>
        <span>{label}</span>
        <span>
          {formatBytes(meter.bytes)} / {formatBytes(meter.limit)}
        </span>
      </div>
      <meter max={meter.limit} value={Math.min(meter.bytes, meter.limit)} />
      {meter.over ? <strong>{t("customCode.reduce")}</strong> : null}
    </div>
  );
}

function formatBytes(bytes: number): string {
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(bytes % 1024 === 0 ? 0 : 1)} KiB`;
}
