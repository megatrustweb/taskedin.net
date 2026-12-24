"use client";

import { useId, type KeyboardEvent, type ReactNode } from "react";
import { useOptionalAdminI18n } from "../i18n/admin-i18n-provider";
import styles from "./admin-section-tabs.module.css";

type Section<T> = { id: T; label: string; icon?: ReactNode; content: ReactNode };

/** In-page tabs keep drafts and table state mounted while another panel is visible. */
export function AdminSectionTabs<T extends string>({
  sections,
  label,
  value,
  onChange
}: Readonly<{
  sections: readonly Section<T>[];
  label: string;
  value: T;
  onChange: (id: T) => void;
}>) {
  const prefix = useId();
  const { direction } = useOptionalAdminI18n();
  const active = sections.find((section) => section.id === value) ?? sections[0];
  if (!active) return null;

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const forward = direction === "rtl" ? "ArrowLeft" : "ArrowRight";
    const backward = direction === "rtl" ? "ArrowRight" : "ArrowLeft";
    const count = sections.length;
    let next: number;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = count - 1;
    else if (event.key === forward) next = (index + 1) % count;
    else if (event.key === backward) next = (index + count - 1) % count;
    else return;
    const section = sections[next];
    if (!section) return;
    event.preventDefault();
    document.getElementById(`${prefix}-tab-${section.id}`)?.focus();
    onChange(section.id);
  }

  return (
    <div className={styles.sections}>
      <div role="tablist" aria-label={label} className={styles.tabs}>
        {sections.map(({ id, label, icon }, index) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`${prefix}-tab-${id}`}
            aria-controls={`${prefix}-panel-${id}`}
            aria-selected={active.id === id}
            tabIndex={active.id === id ? 0 : -1}
            onClick={() => onChange(id)}
            onKeyDown={(event) => navigate(event, index)}
          >
            {icon}
            {label}
          </button>
        ))}
      </div>
      {sections.map(({ id, content }) => (
        <div
          key={id}
          role="tabpanel"
          className={styles.content}
          aria-labelledby={`${prefix}-tab-${id}`}
          id={`${prefix}-panel-${id}`}
          tabIndex={0}
          hidden={active.id !== id}
        >
          {content}
        </div>
      ))}
    </div>
  );
}
