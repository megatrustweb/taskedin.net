"use client";

import { ChevronDown, Layers3 } from "lucide-react";
import { useCallback, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { ConfirmationDialog } from "../../../components/confirmation-dialog";
import { useFocusTrap } from "../../../components/shell/use-focus-trap";
import { Field } from "../../../components/ui";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { CmsPage } from "../../../lib/types";
import type { TemplateSummary } from "../types";
import { localizedTemplateName } from "../page-builder-localization";
import { compositionTemplateLabel, templateApplicationCopy } from "./page-state";
import { TemplatePicker, type TemplateDecision } from "./template-picker";
import styles from "./template-picker.module.css";

export function PageTemplateActions({
  busy,
  canApply,
  hasDrafts,
  onApply,
  page,
  templates
}: Readonly<{
  busy: boolean;
  canApply: boolean;
  hasDrafts: boolean;
  onApply: (templateId: string, mode: "REPLACE" | "APPEND") => Promise<void>;
  page: Pick<
    CmsPage,
    | "compositionMode"
    | "sourceTemplate"
    | "sourceTemplateId"
    | "purpose"
    | "sections"
    | "status"
    | "version"
  >;
  templates: TemplateSummary[];
}>) {
  const translator = useOptionalAdminI18n();
  const { t, locale, number } = translator;
  const listId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const saving = useRef(false);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<(TemplateDecision & { version?: number }) | null>(null);
  const close = useCallback(() => {
    if (saving.current) return;
    setOpen(false);
    setPending(null);
  }, []);
  useFocusTrap({
    active: !!pending,
    containerRef: dialog,
    restoreFocusRef: trigger,
    onEscape: close,
    lockBodyScroll: true
  });

  const source =
    page.sourceTemplate ?? templates.find((template) => template.id === page.sourceTemplateId);
  const label = compositionTemplateLabel({ ...page, sourceTemplate: source }, translator);
  const blocked = busy || !canApply || hasDrafts || pending?.version !== page.version;
  const replacing = pending?.mode === "REPLACE";
  const count = page.sections?.length ?? 0;
  const incoming = pending?.template.sectionCount ?? 0;
  const stale = pending && pending.version !== page.version;

  async function confirm() {
    if (blocked || !pending || saving.current) return;
    saving.current = true;
    try {
      await onApply(pending.template.id, pending.mode);
    } catch {
      // The parent maps version conflicts and failed writes to the shared editor error summary.
    } finally {
      saving.current = false;
      close();
    }
  }

  return (
    <Field label={t("pages.form.template.source")} htmlFor="page-template">
      <button
        ref={trigger}
        type="button"
        className={styles.trigger}
        id="page-template"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        disabled={busy || !canApply}
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <Layers3 aria-hidden size={17} />
        <span>{label}</span>
        {canApply ? <ChevronDown aria-hidden size={16} /> : null}
      </button>
      {open &&
        createPortal(
          <TemplatePicker
            id={listId}
            trigger={trigger}
            busy={busy}
            canApply={canApply}
            hasDrafts={hasDrafts}
            currentId={page.sourceTemplateId}
            purpose={page.purpose}
            templates={templates}
            onClose={close}
            onChoose={(decision) => {
              setOpen(false);
              setPending({ ...decision, version: page.version });
            }}
          />,
          document.body
        )}
      {pending &&
        createPortal(
          <div ref={dialog} className={styles.confirmation}>
            <ConfirmationDialog
              title={t(replacing ? "pages.source.replaceTitle" : "pages.source.appendTitle", {
                name: localizedTemplateName(pending.template, locale)
              })}
              description={t(
                replacing ? "pages.source.replaceDetails" : "pages.source.appendDetails",
                {
                  current: number(count),
                  incoming: number(incoming),
                  total: number(replacing ? incoming : count + incoming)
                }
              )}
              confirmLabel={templateApplicationCopy(pending.mode, translator).action}
              tone={replacing ? "danger" : "primary"}
              confirmDisabled={blocked}
              isBusy={busy}
              onCancel={close}
              onConfirm={() => void confirm()}
            >
              <div className={styles.notice}>
                <p>{t("pages.source.snapshot")}</p>
                {page.status === "PUBLISHED" ? (
                  <strong>{t("pages.source.published")}</strong>
                ) : null}
                {hasDrafts || stale ? (
                  <p role="alert">{t(stale ? "pages.source.stale" : "pages.source.unsaved")}</p>
                ) : null}
              </div>
            </ConfirmationDialog>
          </div>,
          document.body
        )}
    </Field>
  );
}
