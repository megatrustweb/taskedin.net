"use client";

import { Plus, X } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { ColorControls } from "../../components/widgets/background/color-controls";
import { sectionColorPresets } from "@taskedin/shared-types-validation/section-background";
import styles from "./branding-color-popover.module.css";

interface Props {
  id: string;
  anchor: RefObject<HTMLButtonElement | null>;
  name: string;
  color: string;
  presets: readonly string[];
  onChange: (color: string) => void;
  onPresets?: (presets: string[]) => void;
  children?: ReactNode;
}

export function replaceChannel(color: string, index: number, value: number) {
  const offset = 1 + 2 * index;
  return color.slice(0, offset) + value.toString(16).padStart(2, "0") + color.slice(offset + 2);
}

export function BrandingColorPopover({
  id,
  anchor,
  name,
  color,
  presets,
  onChange,
  onPresets,
  children
}: Readonly<Props>) {
  const { t } = useOptionalAdminI18n();
  const popup = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const allPresets = open
    ? Array.from(new Set([...presets, ...sectionColorPresets].map((value) => value.toLowerCase())))
    : [];
  const normalized = color.toLowerCase();
  const stored = presets.some((item) => item.toLowerCase() === normalized);
  useLayoutEffect(() => {
    const element = popup.current;
    const target = anchor.current;
    if (!open || !element || !target) return;
    const reposition = () => {
      const rect = target.getBoundingClientRect();
      const margin = 12,
        gap = 8;
      const { innerWidth: width, innerHeight: height } = window;
      const { offsetWidth, offsetHeight } = element;
      const x = getComputedStyle(target).direction === "rtl" ? rect.right - offsetWidth : rect.left;
      const y =
        height - rect.bottom >= offsetHeight + gap + margin
          ? rect.bottom + gap
          : rect.top - offsetHeight - gap;
      element.style.left = Math.max(margin, Math.min(width - offsetWidth - margin, x)) + "px";
      element.style.top = Math.max(margin, Math.min(height - offsetHeight - margin, y)) + "px";
    };
    reposition();
    const observer = new ResizeObserver(reposition);
    observer.observe(element);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [anchor, name, open]);
  return (
    <div
      ref={popup}
      popover="auto"
      id={id}
      onToggle={(event) => setOpen(event.currentTarget.matches(":popover-open"))}
      role="dialog"
      aria-label={name}
      className={styles.window}
    >
      {open && (
        <>
          <div className={styles.head}>
            <strong>{name}</strong>
            <button
              type="button"
              aria-label={t("common.dialog.close")}
              onClick={() => popup.current?.hidePopover()}
            >
              <X size={17} aria-hidden />
            </button>
          </div>
          <div className={styles.channels} dir="ltr">
            {(["red", "green", "blue"] as const).map((channel, index) => {
              const current = Number.parseInt(color.slice(index * 2 + 1, index * 2 + 3), 16);
              return (
                <label key={channel}>
                  <span>{channel[0]?.toUpperCase()}</span>
                  <input
                    aria-label={t(`general.rgb.${channel}`)}
                    type="range"
                    min={0}
                    max={255}
                    value={current}
                    style={{
                      backgroundImage: `linear-gradient(to right,${replaceChannel(color, index, 0)},${replaceChannel(color, index, 255)})`
                    }}
                    onChange={(event) =>
                      onChange(replaceChannel(color, index, event.currentTarget.valueAsNumber))
                    }
                  />
                  <output>{current}</output>
                </label>
              );
            })}
          </div>
          <ColorControls key={name} color={color} presets={allPresets} onChange={onChange} />
          {(onPresets || children) && (
            <div className={styles.actions}>
              {onPresets && (
                <button
                  type="button"
                  disabled={!stored && (allPresets.includes(normalized) || presets.length >= 24)}
                  onClick={() =>
                    onPresets(
                      stored
                        ? presets.filter((item) => item.toLowerCase() !== normalized)
                        : [...presets, color]
                    )
                  }
                >
                  {stored ? <X size={14} aria-hidden /> : <Plus size={14} aria-hidden />}
                  {t(stored ? "general.removePreset" : "general.addPreset")}
                </button>
              )}
              {children}
            </div>
          )}
        </>
      )}
    </div>
  );
}
