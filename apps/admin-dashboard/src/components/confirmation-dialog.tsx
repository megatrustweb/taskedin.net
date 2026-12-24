"use client";

import { AlertTriangle, X } from "lucide-react";
import type { ReactNode, Ref } from "react";

import { useOptionalAdminI18n } from "../i18n/admin-i18n-provider";
import { Button } from "./ui";

export function ConfirmationDialog({
  dialogRef,
  cancelLabel,
  children,
  confirmLabel,
  confirmDisabled = false,
  description,
  isBusy = false,
  onCancel,
  onConfirm,
  title,
  tone = "danger"
}: Readonly<{
  dialogRef?: Ref<HTMLElement>;
  cancelLabel?: string;
  children?: ReactNode;
  confirmLabel: string;
  confirmDisabled?: boolean;
  description: string;
  isBusy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
  tone?: "danger" | "primary";
}>) {
  const { t } = useOptionalAdminI18n();
  const resolvedCancelLabel = cancelLabel ?? t("common.actions.cancel");

  return (
    <div className="admin-dialog-backdrop">
      <section
        ref={dialogRef}
        aria-describedby="confirmation-dialog-description"
        aria-labelledby="confirmation-dialog-title"
        aria-modal="true"
        className="admin-dialog confirmation-dialog"
        role="alertdialog"
      >
        <header>
          <div>
            <AlertTriangle aria-hidden size={22} />
            <div>
              <h2 id="confirmation-dialog-title">{title}</h2>
              <p id="confirmation-dialog-description">{description}</p>
            </div>
          </div>
          <button
            data-dialog-autofocus={dialogRef ? true : undefined}
            aria-label={t("common.dialog.close")}
            disabled={isBusy}
            onClick={onCancel}
            type="button"
          >
            <X aria-hidden size={18} />
          </button>
        </header>
        {children}
        <footer>
          <Button disabled={isBusy} onClick={onCancel} type="button" variant="secondary">
            {resolvedCancelLabel}
          </Button>
          <Button
            disabled={isBusy || confirmDisabled}
            onClick={onConfirm}
            type="button"
            variant={tone === "danger" ? "danger" : "primary"}
          >
            {isBusy ? t("common.actions.working") : confirmLabel}
          </Button>
        </footer>
      </section>
    </div>
  );
}
