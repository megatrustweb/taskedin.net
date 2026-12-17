"use client";

import { AlertTriangle, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useId, useRef, type RefObject } from "react";

import { useFocusTrap } from "../../components/shell/use-focus-trap";
import { Button } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { EditorDirtySource } from "./editor-dirty-state";
import styles from "./editor-safety.module.css";

const visibleSourceLimit = 4;

export interface UnsavedChangesDialogProps {
  dirtySources: readonly EditorDirtySource[];
  onDiscard: () => void;
  onKeepEditing: () => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

export function boundedDirtySourceLabels(sources: readonly EditorDirtySource[]) {
  const labels = sources.filter((source) => source.dirty).map((source) => source.label);
  return {
    labels: labels.slice(0, visibleSourceLimit),
    remaining: Math.max(0, labels.length - visibleSourceLimit)
  };
}

export function isDialogBackdropDismissal(target: unknown, currentTarget: unknown) {
  return target === currentTarget;
}

export function UnsavedChangesDialog({
  dirtySources,
  onDiscard,
  onKeepEditing,
  restoreFocusRef
}: Readonly<UnsavedChangesDialogProps>) {
  const { t } = useOptionalAdminI18n();
  const dialogRef = useRef<HTMLElement>(null);
  const keepEditingRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const { labels, remaining } = boundedDirtySourceLabels(dirtySources);

  useFocusTrap({
    active: true,
    containerRef: dialogRef,
    initialFocusRef: keepEditingRef,
    lockBodyScroll: true,
    onEscape: onKeepEditing,
    restoreFocusRef
  });

  const dialog = (
    <div
      className="admin-dialog-backdrop"
      onMouseDown={(event) => {
        if (isDialogBackdropDismissal(event.target, event.currentTarget)) onKeepEditing();
      }}
    >
      <section
        aria-describedby={descriptionId}
        aria-labelledby={titleId}
        aria-modal="true"
        className={`admin-dialog ${styles.unsavedDialog}`}
        ref={dialogRef}
        role="alertdialog"
      >
        <header>
          <div>
            <span className={styles.warningIcon}>
              <AlertTriangle aria-hidden size={22} />
            </span>
            <div>
              <h2 id={titleId}>{t("common.editorSafety.unsaved.title")}</h2>
              <p id={descriptionId}>{t("common.editorSafety.unsaved.description")}</p>
            </div>
          </div>
          <button
            aria-label={t("common.editorSafety.unsaved.close")}
            onClick={onKeepEditing}
            type="button"
          >
            <X aria-hidden size={18} />
          </button>
        </header>
        {labels.length ? (
          <div className={styles.changedAreas}>
            <strong>{t("common.editorSafety.unsaved.changedAreas")}</strong>
            <ul>
              {labels.map((label, index) => (
                <li key={`${label}-${index}`}>{label}</li>
              ))}
            </ul>
            {remaining ? (
              <p>{t("common.editorSafety.unsaved.remaining", { count: remaining })}</p>
            ) : null}
          </div>
        ) : null}
        <footer>
          <button
            autoFocus
            className="button"
            onClick={onKeepEditing}
            ref={keepEditingRef}
            type="button"
          >
            {t("common.editorSafety.unsaved.keepEditing")}
          </button>
          <Button onClick={onDiscard} type="button" variant="danger">
            {t("common.editorSafety.unsaved.discard")}
          </Button>
        </footer>
      </section>
    </div>
  );
  return typeof document === "undefined" ? dialog : createPortal(dialog, document.body);
}
