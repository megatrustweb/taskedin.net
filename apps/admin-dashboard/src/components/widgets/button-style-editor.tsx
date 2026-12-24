"use client";

import {
  inheritedButtonSlot,
  isBlockButtonStyles,
  type BlockButtonSlot,
  type BlockButtonStyle
} from "@taskedin/shared-types-validation";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { issueMessage } from "../../features/page-builder/section-editors/issue-fields";
import type { WidgetEditorProps } from "../../features/page-builder/section-editors/types";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { AdminDialog } from "../admin-dialog";
import { ButtonStyleGallery, ButtonStylePreview } from "./button-style-gallery";
import { buttonGalleryDefault, buttonSlots, withButtonSetting } from "./button-style-state";
import styles from "./button-style-editor.module.css";

export function ButtonStyleEditor({ issues = [], widget, value, onChange }: WidgetEditorProps) {
  const { t, locale, number } = useOptionalAdminI18n();
  const { slots, cards, preset } = buttonSlots(widget, value, locale);
  const error = issueMessage(issues, "config.buttonStyles");
  if (!slots.size && !error) return null;
  const current = isBlockButtonStyles(value.config.buttonStyles) ? value.config.buttonStyles : {};

  function select(slot: BlockButtonSlot, label: string) {
    const source = inheritedButtonSlot(slot, current);
    return (
      <ButtonStylePicker
        key={slot}
        label={label}
        slot={slot}
        selected={current[slot]}
        source={source}
        inherited={
          (source && current[source]) ?? buttonGalleryDefault(widget.rendererKey, preset, slot)
        }
        onSelect={(style) => onChange(withButtonSetting(value, slot, style))}
      />
    );
  }

  return (
    <section
      className={styles.panel}
      id="widget-buttons-panel"
      tabIndex={-1}
      aria-labelledby="widget-buttons-heading"
      aria-describedby={error ? "widget-buttons-error" : undefined}
    >
      <strong id="widget-buttons-heading">{t("widgets.buttons.title")}</strong>
      {error ? (
        <p id="widget-buttons-error" className="field-error">
          {error}
        </p>
      ) : null}
      <div className={styles.rows}>
        {Array.from(slots, (slot) => select(slot, t(`widgets.buttons.${slot}`)))}
      </div>
      {cards.size ? (
        <details>
          <summary>{t("widgets.buttons.individual", { count: number(cards.size) })}</summary>
          <div className={styles.rows}>
            {Array.from(cards, ([slot, title], index) => {
              const name = t("widgets.buttons.card", { number: number(index + 1) });
              return select(slot, title ? `${name} · ${title}` : name);
            })}
          </div>
        </details>
      ) : null}
    </section>
  );
}

export function ButtonStylePicker({
  resetLabel,
  label,
  slot,
  source,
  inherited,
  selected,
  onSelect
}: Readonly<{
  label: string;
  resetLabel?: string;
  slot: BlockButtonSlot | `header:${string}`;
  source?: "cards" | "quote";
  inherited?: BlockButtonStyle;
  selected?: BlockButtonStyle;
  onSelect: (style: BlockButtonStyle | "") => void;
}>) {
  const { t } = useOptionalAdminI18n();
  const [open, setOpen] = useState(false);
  const style = selected ?? inherited;
  const id = `widget-button-${slot}`;
  const origin =
    resetLabel ??
    t(
      source === "cards"
        ? "widgets.buttons.inherit"
        : source === "quote"
          ? "widgets.buttons.inheritQuote"
          : "widgets.buttons.original"
    );
  return (
    <div className={styles.field}>
      <button
        type="button"
        className={styles.trigger}
        aria-haspopup="dialog"
        aria-label={label}
        aria-describedby={
          style && !selected ? `${id}-description ${id}-status` : `${id}-description`
        }
        id={id}
        onClick={() => setOpen(true)}
      >
        <ButtonStylePreview style={style} />
        <span className={styles.copy}>
          <span>
            <strong dir="auto">{label}</strong>
            {style && !selected ? (
              <small id={`${id}-status`}>
                {t(source ? "widgets.buttons.shared" : "widgets.buttons.auto")}
              </small>
            ) : null}
          </span>
          <span id={`${id}-description`}>{style ? t(`widgets.buttons.${style}`) : origin}</span>
        </span>
        <ChevronDown aria-hidden size={16} />
      </button>
      {open ? (
        <AdminDialog
          open
          size="large"
          title={t("widgets.buttons.title")}
          description={label}
          onClose={() => setOpen(false)}
        >
          <ButtonStyleGallery
            selected={selected}
            inherited={inherited}
            origin={origin}
            onSelect={(next) => {
              if (next !== (selected ?? "")) onSelect(next);
              setOpen(false);
            }}
          />
        </AdminDialog>
      ) : null}
    </div>
  );
}
