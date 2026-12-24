"use client";

import { X } from "lucide-react";
import { createPortal } from "react-dom";
import { useEffect, useId, useRef, type ReactNode } from "react";

import { useOptionalAdminI18n } from "../i18n/admin-i18n-provider";
import { TableIconButton } from "./data-table/admin-data-table";
import styles from "./admin-dialog.module.css";

export type AdminDialogCloseReason = "escape" | "backdrop" | "close-button";

let bodyScrollLockCount = 0;
let bodyOverflowBeforeLock = "";

function lockBodyScroll() {
  if (bodyScrollLockCount === 0) {
    bodyOverflowBeforeLock = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  bodyScrollLockCount += 1;
}

function unlockBodyScroll() {
  bodyScrollLockCount = Math.max(0, bodyScrollLockCount - 1);
  if (bodyScrollLockCount === 0) {
    document.body.style.overflow = bodyOverflowBeforeLock;
    bodyOverflowBeforeLock = "";
  }
}

export function canDismissAdminDialog({
  isBusy
}: {
  isBusy: boolean;
  reason: AdminDialogCloseReason;
}) {
  return !isBusy;
}

export function AdminDialogFrame({
  children,
  closeLabel,
  description,
  footer,
  onClose,
  size = "medium",
  title,
  dialogRef
}: Readonly<{
  children: ReactNode;
  closeLabel: string;
  description?: string;
  footer?: ReactNode;
  onClose: () => void;
  size?: "medium" | "large" | "wide";
  title: string;
  dialogRef?: React.Ref<HTMLElement>;
}>) {
  const generatedId = useId().replace(/:/gu, "");
  const titleId = `admin-dialog-title-${generatedId}`;
  const descriptionId = `admin-dialog-description-${generatedId}`;
  return (
    <section
      aria-describedby={description ? descriptionId : undefined}
      aria-labelledby={titleId}
      aria-modal="true"
      className={`${styles.dialog} ${styles[size]}`}
      ref={dialogRef}
      role="dialog"
      tabIndex={-1}
    >
      <header className={styles.header}>
        <div className={styles.heading}>
          <h2 id={titleId}>{title}</h2>
          {description ? <p id={descriptionId}>{description}</p> : null}
        </div>
        <TableIconButton icon={<X aria-hidden size={19} />} label={closeLabel} onClick={onClose} />
      </header>
      <div className={styles.body}>{children}</div>
      {footer ? <footer className={styles.footer}>{footer}</footer> : null}
    </section>
  );
}

export function AdminDialog({
  children,
  closeLabel,
  description,
  footer,
  isBusy = false,
  isDirty = false,
  onClose,
  onDiscardRequest,
  open,
  size = "medium",
  title
}: Readonly<{
  children: ReactNode;
  closeLabel?: string;
  description?: string;
  footer?: ReactNode;
  isBusy?: boolean;
  isDirty?: boolean;
  onClose: () => void;
  onDiscardRequest?: () => void;
  open: boolean;
  size?: "medium" | "large" | "wide";
  title: string;
}>) {
  const { t } = useOptionalAdminI18n();
  const { dialogRef, requestClose } = useAdminDialog({
    isBusy,
    isDirty,
    onClose,
    onDiscardRequest,
    open
  });
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className={styles.backdrop}
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) requestClose("backdrop");
      }}
    >
      <AdminDialogFrame
        closeLabel={closeLabel ?? t("common.dialog.close")}
        description={description}
        dialogRef={dialogRef}
        footer={footer}
        onClose={() => requestClose("close-button")}
        size={size}
        title={title}
      >
        {children}
      </AdminDialogFrame>
    </div>,
    document.body
  );
}

export function useAdminDialog({
  isBusy = false,
  isDirty = false,
  onClose,
  onDiscardRequest,
  open
}: {
  isBusy?: boolean;
  isDirty?: boolean;
  onClose: () => void;
  onDiscardRequest?: () => void;
  open: boolean;
}) {
  const dialogRef = useRef<HTMLElement | null>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const stateRef = useRef({ isBusy, isDirty, onClose, onDiscardRequest });
  stateRef.current = { isBusy, isDirty, onClose, onDiscardRequest };

  function requestClose(reason: AdminDialogCloseReason) {
    const current = stateRef.current;
    if (!canDismissAdminDialog({ isBusy: current.isBusy, reason })) return;
    if (current.isDirty && current.onDiscardRequest) current.onDiscardRequest();
    else current.onClose();
  }

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement | null;
    lockBodyScroll();
    const initialFocus = dialogRef.current?.querySelector<HTMLElement>("[data-dialog-autofocus]");
    (initialFocus ?? dialogRef.current)?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      const activeDialog = document.activeElement?.closest('[aria-modal="true"]');
      if (
        event.defaultPrevented ||
        event.isComposing ||
        (activeDialog && activeDialog !== dialogRef.current)
      )
        return;
      if (event.key === "Escape") requestClose("escape");
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = [
        ...dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
        )
      ].filter((node) => !node.closest("[hidden],[inert]") && node.getClientRects().length > 0);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      unlockBodyScroll();
      previousFocus.current?.focus({ preventScroll: true });
    };
  }, [open]);

  return { dialogRef, requestClose };
}
