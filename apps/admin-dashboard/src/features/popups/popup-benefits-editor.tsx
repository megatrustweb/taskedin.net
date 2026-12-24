"use client";

import { ArrowDown, ArrowUp, ChevronDown, GripVertical, Plus, Trash2 } from "lucide-react";
import { useRef, useState, type PointerEvent } from "react";
import { LocalizedField, type LocalizedFieldLanguage } from "../../components/localized-field";
import { Button } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { PopupEditorIssue } from "./popup-editor-errors";
import { popupLocalizedErrors } from "./popup-issue-fields";
import { PopupBenefitSymbol } from "./popup-benefit-symbol";
import {
  addPopupBenefit,
  movePopupBenefit,
  reorderPopupBenefit,
  removePopupBenefit,
  updatePopupBenefit,
  type PopupFormState
} from "./popup-editor-state";
import styles from "./popup-benefits.module.css";

export function PopupBenefitsEditor({
  issues = [],
  language = "en",
  onChange,
  onLanguageChange = () => undefined,
  value,
  canReadMedia = true
}: Readonly<{
  issues?: PopupEditorIssue[];
  language?: LocalizedFieldLanguage;
  onChange: (value: PopupFormState) => void;
  onLanguageChange?: (language: LocalizedFieldLanguage) => void;
  value: PopupFormState;
  canReadMedia?: boolean;
}>) {
  const { number, t } = useOptionalAdminI18n();
  const [closed, setClosed] = useState<Set<string>>(
    () => new Set(value.benefits.slice(1).map((row) => row.id))
  );
  const [drag, setDrag] = useState<{ id: string; target: number } | null>(null);
  const list = useRef<HTMLElement>(null);
  function toggle(id: string) {
    setClosed((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function add() {
    const id =
      "benefit_" +
      Array.from(crypto.getRandomValues(new Uint32Array(3)), (part) => part.toString(36)).join("_");
    onChange(addPopupBenefit(value, id));
    requestAnimationFrame(() =>
      document.getElementById("popup-benefit-row-" + id)?.scrollIntoView({ block: "nearest" })
    );
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    if (!drag || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const row = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>("[data-popup-benefit]");
    const target = row && list.current?.contains(row) ? Number(row.dataset.popupBenefit) : -1;
    if (target !== drag.target) setDrag({ ...drag, target });
    const pane = list.current?.closest(".visual-section-inspector__body");
    const box = pane?.getBoundingClientRect();
    if (box && pane) {
      if (event.clientY < box.top + 40) pane.scrollTop -= 12;
      if (event.clientY > box.bottom - 40) pane.scrollTop += 12;
    }
  }
  return (
    <section ref={list} aria-labelledby="popup-benefit-list-title" className={styles.list}>
      <div className={styles.bar}>
        <h3 id="popup-benefit-list-title">
          {t("popups.benefits.title")}{" "}
          <bdi>
            {number(value.benefits.length)} / {number(8)}
          </bdi>
        </h3>
        <Button disabled={value.benefits.length >= 8} onClick={add} type="button">
          <Plus size={16} aria-hidden />
          {t("popups.benefits.add")}
        </Button>
      </div>
      {!value.benefits.length && <p className={styles.empty}>{t("popups.benefits.empty")}</p>}
      {value.benefits.map((row, index) => {
        const errors = popupLocalizedErrors(issues, "popup-benefit-" + index);
        const open = Boolean(errors?.ar || errors?.en) || !closed.has(row.id);
        const label = t("popups.benefits.label", { number: number(index + 1) });
        const bodyId = "popup-benefit-fields-" + row.id;
        return (
          <article
            key={row.id}
            id={"popup-benefit-row-" + row.id}
            className={styles.row}
            data-popup-benefit={index}
            data-dragging={drag?.id === row.id}
            data-drop={drag?.target === index && drag.id !== row.id}
            data-history-item={"popup-benefit:" + row.id}
          >
            <div className={styles.header}>
              <button
                type="button"
                className={styles.grip}
                aria-label={t("popups.benefits.drag")}
                title={t("popups.benefits.drag")}
                onPointerDown={(event) => {
                  if (event.button !== 0 || !event.isPrimary) return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  setDrag({ id: row.id, target: index });
                }}
                onPointerMove={move}
                onPointerCancel={() => setDrag(null)}
                onLostPointerCapture={() => setDrag(null)}
                onPointerUp={() => {
                  if (drag && drag.target >= 0 && drag.target !== index)
                    onChange(reorderPopupBenefit(value, drag.id, drag.target));
                  setDrag(null);
                }}
              >
                <GripVertical size={17} aria-hidden />
              </button>
              <button
                type="button"
                className={styles.toggle}
                aria-expanded={open}
                aria-controls={bodyId}
                onClick={() => toggle(row.id)}
              >
                <span>
                  {label}
                  {!open && row[language] && <small>{row[language]}</small>}
                </span>
                <ChevronDown size={15} aria-hidden />
              </button>
              <button
                type="button"
                aria-label={t("popups.benefits.moveUp")}
                title={t("popups.benefits.moveUp")}
                disabled={index === 0}
                onClick={() => onChange(movePopupBenefit(value, row.id, -1))}
              >
                <ArrowUp size={15} aria-hidden />
              </button>
              <button
                type="button"
                aria-label={t("popups.benefits.moveDown")}
                title={t("popups.benefits.moveDown")}
                disabled={index === value.benefits.length - 1}
                onClick={() => onChange(movePopupBenefit(value, row.id, 1))}
              >
                <ArrowDown size={15} aria-hidden />
              </button>
              <button
                type="button"
                aria-label={t("popups.benefits.remove")}
                title={t("popups.benefits.remove")}
                className={styles.remove}
                onClick={() => onChange(removePopupBenefit(value, row.id))}
              >
                <Trash2 size={15} aria-hidden />
              </button>
            </div>
            <div className={styles.fields} id={bodyId} hidden={!open}>
              <LocalizedField
                errors={errors}
                id={"popup-benefit-" + index}
                kind="formattedText"
                maxLength={500}
                rows={2}
                label={t("popups.benefits.copy")}
                language={language}
                onLanguageChange={onLanguageChange}
                value={{ ar: row.ar, en: row.en }}
                onChange={(code, text) => onChange(updatePopupBenefit(value, row.id, code, text))}
              />
              {open && (
                <PopupBenefitSymbol
                  canReadMedia={canReadMedia}
                  form={value}
                  row={row}
                  language={language}
                  onLanguageChange={onLanguageChange}
                  update={(patch) =>
                    onChange({
                      ...value,
                      benefits: value.benefits.map((item) =>
                        item.id === row.id ? { ...item, ...patch } : item
                      )
                    })
                  }
                />
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
}
