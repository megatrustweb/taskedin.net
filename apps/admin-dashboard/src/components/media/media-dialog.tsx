"use client";

import { X } from "lucide-react";
import { createPortal } from "react-dom";
import { useEffect, useRef, type ReactNode } from "react";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { TableIconButton } from "../data-table/admin-data-table";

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

export function MediaDialog({
  children,
  description,
  onClose,
  open,
  size = "large",
  title,
  titleLeading
}: Readonly<{
  children: ReactNode;
  description?: string;
  onClose: () => void;
  open: boolean;
  size?: "medium" | "large" | "wide" | "viewer" | "editor";
  title: string;
  titleLeading?: ReactNode;
}>) {
  const { t } = useAdminI18n();
  const dialogRef = useRef<HTMLElement | null>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement | null;
    lockBodyScroll();
    const initialFocus = dialogRef.current?.querySelector<HTMLElement>("[data-dialog-autofocus]");
    (initialFocus ?? dialogRef.current)?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      const backdrops = document.querySelectorAll<HTMLElement>(".media-dialog-backdrop");
      if (backdrops.item(backdrops.length - 1) !== dialogRef.current?.parentElement) return;
      if (event.key === "Escape") onCloseRef.current();
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = [
        ...dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
        )
      ];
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
      unlockBodyScroll();
      window.removeEventListener("keydown", onKeyDown);
      previousFocus.current?.focus();
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      aria-label={title}
      aria-modal="true"
      className="media-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) onClose();
      }}
      role="dialog"
    >
      <section className={`media-dialog media-dialog--${size}`} ref={dialogRef} tabIndex={-1}>
        <header className="media-dialog__header">
          <div className="media-dialog__title-group">
            {titleLeading}
            <div>
              <h2>{title}</h2>
              {description ? <p>{description}</p> : null}
            </div>
          </div>
          <TableIconButton
            icon={<X aria-hidden="true" size={19} />}
            label={t("media.actions.close", { title })}
            onClick={onClose}
          />
        </header>
        <div className="media-dialog__body">{children}</div>
      </section>
    </div>,
    document.body
  );
}
