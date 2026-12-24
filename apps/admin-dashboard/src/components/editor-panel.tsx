"use client";

import { ChevronDown, type LucideIcon } from "lucide-react";
import { useId, type ReactNode } from "react";
import styles from "./editor-panel.module.css";

export function EditorPanel({
  children,
  className,
  defaultOpen = true,
  description,
  icon: Icon,
  id,
  onOpenChange,
  title
}: Readonly<{
  children: ReactNode;
  className?: string;
  defaultOpen?: boolean;
  description?: ReactNode;
  icon: LucideIcon;
  id?: string;
  onOpenChange?: (open: boolean) => void;
  title: string;
}>) {
  const heading = useId();
  return (
    <details
      aria-labelledby={heading}
      className={["panel", styles.panel, className].filter(Boolean).join(" ")}
      id={id}
      onInvalidCapture={(event) => {
        // Native validation runs before submit. Reveal every enclosing panel for focus.
        event.currentTarget.open = true;
      }}
      open={defaultOpen}
      onToggle={onOpenChange && ((event) => onOpenChange(event.currentTarget.open))}
      tabIndex={-1}
    >
      <summary className={styles.heading}>
        <Icon aria-hidden className={styles.icon} size={19} />
        <div>
          <h2 id={heading}>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        <ChevronDown aria-hidden className={styles.chevron} size={18} />
      </summary>
      <div className={styles.content}>{children}</div>
    </details>
  );
}
