"use client";

import Link from "next/link";
import { MoreHorizontal } from "lucide-react";
import { createPortal } from "react-dom";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import type { AdminDirection } from "../../i18n/admin-locale";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { TableIconButton } from "./admin-data-table";

export interface TableActionItem {
  disabled?: boolean;
  href?: string;
  icon: ReactNode;
  label: string;
  newTab?: boolean;
  onSelect?: () => void;
  tone?: "neutral" | "danger";
}

export function tableActionLinkProps(newTab = false) {
  return newTab ? ({ target: "_blank", rel: "noopener noreferrer" } as const) : {};
}

export function tableActionScrollClosesMenu(target: { tagName?: string } | null): boolean {
  return target?.tagName !== "INPUT" && target?.tagName !== "TEXTAREA";
}

export function tableActionMenuDismissesOnKey(key: string): boolean {
  return key === "Escape";
}

export function resolveTableActionMenuLeft(
  trigger: Pick<DOMRect, "left" | "right">,
  menuWidth: number,
  viewportWidth: number,
  direction: AdminDirection
) {
  const alignedLeft = direction === "rtl" ? trigger.left : trigger.right - menuWidth;
  return Math.max(8, Math.min(alignedLeft, viewportWidth - menuWidth - 8));
}

export function tableActionItemAttributes({
  disabled = false,
  tone = "neutral"
}: Pick<TableActionItem, "disabled" | "tone">) {
  return {
    className: `table-actions-menu__item${
      tone === "danger" ? " table-actions-menu__item--danger" : ""
    }`,
    "data-disabled": disabled ? "true" : undefined,
    "data-tone": tone
  } as const;
}

// Rows and portalled menu items may be remounted before a dialog captures its opener.
export function restoreTableActionFocus(triggerId: string) {
  requestAnimationFrame(() => {
    if (document.activeElement === document.body)
      document.getElementById(triggerId)?.focus({ preventScroll: true });
  });
}

export function TableActionsMenu({
  items,
  label,
  triggerId
}: Readonly<{ items: TableActionItem[]; label: string; triggerId?: string }>) {
  const { direction } = useOptionalAdminI18n();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: 0, top: 0, ready: false });

  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !menuRef.current) return;
    const trigger = triggerRef.current.getBoundingClientRect();
    const menu = menuRef.current.getBoundingClientRect();
    const left = resolveTableActionMenuLeft(trigger, menu.width, window.innerWidth, direction);
    const roomBelow = window.innerHeight - trigger.bottom;
    const top = roomBelow >= menu.height + 8 ? trigger.bottom + 6 : trigger.top - menu.height - 6;
    setPosition({ left, top: Math.max(8, top), ready: true });
  }, [direction, open]);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (
        event.target instanceof Node &&
        (menuRef.current?.contains(event.target) || triggerRef.current?.contains(event.target))
      ) {
        return;
      }
      setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (!tableActionMenuDismissesOnKey(event.key)) return;
      setOpen(false);
      triggerRef.current?.focus({ preventScroll: true });
    };
    const closeOnScroll = (event: Event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (tableActionScrollClosesMenu(target)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", closeOnScroll, true);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", close);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", closeOnScroll, true);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div className="table-actions-menu">
      <TableIconButton
        id={triggerId}
        aria-expanded={open}
        aria-haspopup="menu"
        icon={<MoreHorizontal aria-hidden size={18} />}
        label={label}
        onClick={() => setOpen((current) => !current)}
        ref={triggerRef}
      />
      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              className="table-actions-menu__popover"
              data-ready={position.ready}
              ref={menuRef}
              role="menu"
              style={{ left: position.left, top: position.top }}
            >
              {items.map((item) =>
                item.href ? (
                  <Link
                    aria-disabled={item.disabled || undefined}
                    href={item.disabled ? "#" : item.href}
                    key={item.label}
                    onClick={(event) => {
                      if (item.disabled) event.preventDefault();
                      else setOpen(false);
                    }}
                    role="menuitem"
                    tabIndex={item.disabled ? -1 : undefined}
                    {...tableActionItemAttributes(item)}
                    {...(item.disabled ? {} : tableActionLinkProps(item.newTab))}
                  >
                    <span aria-hidden className="table-actions-menu__icon">
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </Link>
                ) : (
                  <button
                    disabled={item.disabled}
                    key={item.label}
                    onClick={() => {
                      setOpen(false);
                      item.onSelect?.();
                    }}
                    role="menuitem"
                    type="button"
                    {...tableActionItemAttributes(item)}
                  >
                    <span aria-hidden className="table-actions-menu__icon">
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </button>
                )
              )}
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
