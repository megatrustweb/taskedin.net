import {
  blockButtonStyles,
  isBlockButtonStyles,
  type BlockButtonSlot
} from "@taskedin/shared-types-validation";
import { issueMessage } from "../../features/page-builder/section-editors/issue-fields";
import type { WidgetEditorProps } from "../../features/page-builder/section-editors/types";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { Field, SelectInput } from "../ui";
import { buttonSlots, withButtonSetting } from "./button-style-state";
import styles from "./button-style-editor.module.css";

export function ButtonStyleEditor({ issues = [], widget, value, onChange }: WidgetEditorProps) {
  const { t, locale, number } = useOptionalAdminI18n();
  const { slots, cards } = buttonSlots(widget, value, locale);
  const error = issueMessage(issues, "config.buttonStyles");
  if (!slots.size && !error) return null;
  const current = isBlockButtonStyles(value.config.buttonStyles) ? value.config.buttonStyles : {};

  function select(slot: BlockButtonSlot, label: string) {
    const card = slot.startsWith("card:");
    const style = current[slot] ?? (card ? current.cards : undefined);
    return (
      <div className={styles.row} key={slot}>
        <Field label={label}>
          <SelectInput
            value={current[slot] ?? ""}
            onChange={(event) =>
              onChange(withButtonSetting(value, slot, event.currentTarget.value))
            }
          >
            <option value="">
              {t(card ? "widgets.buttons.inherit" : "widgets.buttons.original")}
            </option>
            {blockButtonStyles.map((choice) => (
              <option key={choice} value={choice}>
                {t(`widgets.buttons.${choice}`)}
              </option>
            ))}
          </SelectInput>
        </Field>
        {style ? <span className={styles.swatch} data-style={style} aria-hidden /> : null}
      </div>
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
      {Array.from(slots, (slot) => select(slot, t(`widgets.buttons.${slot}`)))}
      {cards.size ? (
        <details>
          <summary>{t("widgets.buttons.individual", { count: number(cards.size) })}</summary>
          <div className="widget-settings-grid">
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
