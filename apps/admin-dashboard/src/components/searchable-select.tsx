"use client";

import { Check, ChevronDown, Search } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useOptionalAdminI18n } from "../i18n/admin-i18n-provider";
import { BidiUrl } from "./bidi-isolate";
import styles from "./searchable-select.module.css";

export type SearchOption = {
  value: string;
  label: string;
  keywords?: string;
  group?: string;
  badge?: string;
  detail?: string;
  detailIsUrl?: boolean;
  disabled?: boolean;
};

function normalized(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[\u0640\p{Mark}]/gu, "")
    .toLowerCase()
    .trim();
}

export function filterOptions(options: readonly SearchOption[], query: string) {
  const words = normalized(query).split(/\s+/u).filter(Boolean);
  if (!words.length) return options;
  return options.filter((option) => {
    const haystack = normalized(
      [option.label, option.detail, option.keywords, option.group, option.badge, option.value].join(
        " "
      )
    );
    return words.every((word) => haystack.includes(word));
  });
}

export function SearchableSelect({
  label,
  value,
  options,
  onChange,
  disabled,
  id,
  placeholder,
  describedBy,
  hideLabel = false
}: Readonly<{
  label: string;
  value: string;
  options: readonly SearchOption[];
  onChange: (next: string) => void;
  disabled?: boolean;
  id?: string;
  placeholder?: string;
  describedBy?: string;
  hideLabel?: boolean;
}>) {
  const { t, direction } = useOptionalAdminI18n();
  const key = useId();
  const listId = key + "-list";
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const selected = options.find((item) => item.value === value);
  const matches = open ? filterOptions(options, query) : [];
  const active = matches[cursor];
  const caption = selected?.label || placeholder || label;
  const close = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };
  function show() {
    setQuery("");
    setCursor(
      Math.max(
        0,
        options.findIndex((item) => item.value === value)
      )
    );
    setOpen(true);
  }
  function choose(option: SearchOption) {
    if (option.disabled) return;
    onChange(option.value);
    close();
  }

  useLayoutEffect(() => {
    const anchor = trigger.current,
      body = panel.current;
    if (!open || !anchor || !body) return;
    function position() {
      if (!anchor || !body) return;
      const box = anchor.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) {
        setOpen(false);
        return;
      }
      const room = innerHeight - box.bottom;
      const above = room < 260 && box.top > room;
      const width = Math.min(Math.max(box.width, 292), innerWidth - 24);
      Object.assign(body.style, {
        width: width + "px",
        maxHeight: Math.max(110, Math.min(345, (above ? box.top : room) - 18)) + "px",
        left:
          Math.max(
            12,
            Math.min(innerWidth - width - 12, direction === "rtl" ? box.right - width : box.left)
          ) + "px",
        top: above ? "auto" : box.bottom + 5 + "px",
        bottom: above ? innerHeight - box.top + 5 + "px" : "auto"
      });
    }
    function outside(event: Event) {
      if (
        event.target instanceof Node &&
        !anchor?.contains(event.target) &&
        !body?.contains(event.target)
      )
        setOpen(false);
    }
    position();
    search.current?.focus({ preventScroll: true });
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [open, direction]);
  useLayoutEffect(() => {
    if (open) document.getElementById(listId + "-" + cursor)?.scrollIntoView({ block: "nearest" });
  }, [cursor, listId, open, query]);
  return (
    <div className={styles.field}>
      {!hideLabel ? <label htmlFor={id ?? key}>{label}</label> : null}
      <button
        ref={trigger}
        type="button"
        className={styles.trigger}
        id={id ?? key}
        aria-label={label}
        data-placeholder={placeholder}
        data-value={value}
        title={[caption, selected?.detail].filter(Boolean).join(" — ")}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listId : undefined}
        aria-describedby={describedBy}
        disabled={disabled}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => {
          if (["ArrowDown", "ArrowUp"].includes(e.key)) {
            e.preventDefault();
            show();
          }
        }}
      >
        <span>
          <bdi>{caption}</bdi>
          {selected?.detail ? <small>{selected.detail}</small> : null}
        </span>
        {selected?.badge ? <em>{selected.badge}</em> : null}
        <ChevronDown size={16} aria-hidden />
      </button>
      {open
        ? createPortal(
            <div
              ref={panel}
              dir={direction}
              className={styles.panel}
              onKeyDown={(e) => {
                if (e.key === "Escape" || e.key === "Tab") {
                  e.stopPropagation();
                  if (e.key === "Escape") e.preventDefault();
                  close();
                  return;
                }
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (active) choose(active);
                  return;
                }
                if (["ArrowDown", "ArrowUp"].includes(e.key) && matches.length) {
                  e.preventDefault();
                  const step = e.key === "ArrowDown" ? 1 : -1;
                  setCursor((cursor + step + matches.length) % matches.length);
                }
              }}
            >
              <div className={styles.search}>
                <Search size={16} aria-hidden />
                <input
                  type="search"
                  role="combobox"
                  ref={search}
                  value={query}
                  aria-expanded="true"
                  aria-controls={listId}
                  aria-autocomplete="list"
                  aria-label={t("common.actions.search") + " · " + label}
                  placeholder={t("common.actions.search")}
                  aria-activedescendant={active ? listId + "-" + cursor : undefined}
                  onChange={(e) => {
                    setQuery(e.currentTarget.value);
                    setCursor(0);
                  }}
                />
              </div>
              <div role="listbox" aria-label={label} id={listId} className={styles.list}>
                {matches.map((option, index) => (
                  <div
                    role="option"
                    id={listId + "-" + index}
                    key={option.value}
                    aria-disabled={option.disabled || undefined}
                    aria-selected={option.value === value}
                    data-current={index === cursor}
                    className={styles.option}
                    onClick={() => choose(option)}
                  >
                    <span>
                      {option.group ? <small>{option.group}</small> : null}
                      <bdi>{option.label}</bdi>
                      {option.detail ? (
                        <small>
                          {option.detailIsUrl ? <BidiUrl>{option.detail}</BidiUrl> : option.detail}
                        </small>
                      ) : null}
                    </span>
                    {option.badge ? <em>{option.badge}</em> : null}
                    {option.value === value ? <Check size={16} aria-hidden /> : null}
                  </div>
                ))}
              </div>
              {!matches.length ? <p role="status">{t("common.picker.empty")}</p> : null}
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
