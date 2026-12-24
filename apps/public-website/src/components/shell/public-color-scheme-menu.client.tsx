"use client";

import { Check, ChevronDown, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent
} from "react";

import {
  PUBLIC_COLOR_SCHEME_OPTIONS,
  getPublicThemeRevealOrigin,
  type PublicColorSchemePreference,
  type PublicThemeRevealOrigin
} from "../../lib/public-color-scheme";
import type { SupportedLanguage } from "../../lib/types";
import { usePublicColorScheme } from "./public-color-scheme-provider.client";

export interface PublicColorSchemeMenuMessages {
  menuLabel: string;
  optionLabels: Readonly<Record<PublicColorSchemePreference, string>>;
  triggerLabel(modeLabel: string): string;
}

export const EN_PUBLIC_COLOR_SCHEME_MESSAGES: PublicColorSchemeMenuMessages = Object.freeze({
  menuLabel: "Appearance",
  optionLabels: { light: "Light", dark: "Dark", system: "System" },
  triggerLabel: (modeLabel: string) => `Current appearance: ${modeLabel}. Choose display mode`
});

export const AR_PUBLIC_COLOR_SCHEME_MESSAGES: PublicColorSchemeMenuMessages = Object.freeze({
  menuLabel: "المظهر",
  optionLabels: { light: "فاتح", dark: "داكن", system: "النظام" },
  triggerLabel: (modeLabel: string) => `المظهر الحالي: ${modeLabel}. اختر وضع العرض`
});

const preferenceIcons: Readonly<Record<PublicColorSchemePreference, LucideIcon>> = {
  light: Sun,
  dark: Moon,
  system: Monitor
};

export function nextPublicColorSchemeIndex(currentIndex: number, key: string, optionCount: number) {
  if (optionCount <= 0) return currentIndex;
  if (key === "Home") return 0;
  if (key === "End") return optionCount - 1;
  if (key === "ArrowDown") return (currentIndex + 1) % optionCount;
  if (key === "ArrowUp") return (currentIndex - 1 + optionCount) % optionCount;
  return currentIndex;
}

export function PublicColorSchemeMenu({ language }: Readonly<{ language: SupportedLanguage }>) {
  const { preference, setPreference } = usePublicColorScheme();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const messages =
    language === "ar" ? AR_PUBLIC_COLOR_SCHEME_MESSAGES : EN_PUBLIC_COLOR_SCHEME_MESSAGES;
  const selectedIndex = PUBLIC_COLOR_SCHEME_OPTIONS.indexOf(preference);
  const PreferenceIcon = preferenceIcons[preference];
  const triggerLabel = messages.triggerLabel(messages.optionLabels[preference]);
  const menuId = "public-color-scheme-menu";

  const optionEntries = useMemo(
    () =>
      PUBLIC_COLOR_SCHEME_OPTIONS.map((option) => ({
        Icon: preferenceIcons[option],
        label: messages.optionLabels[option],
        option
      })),
    [messages]
  );

  useEffect(() => {
    if (!isOpen) return;
    optionRefs.current[selectedIndex]?.focus({ preventScroll: true });

    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen, selectedIndex]);

  function closeAndRestoreFocus() {
    setIsOpen(false);
    // The sticky header can be translated above its original document position.
    triggerRef.current?.focus({ preventScroll: true });
  }

  function selectPreference(option: PublicColorSchemePreference, origin: PublicThemeRevealOrigin) {
    setPreference(option, origin);
    closeAndRestoreFocus();
  }

  function pointerOrControlCenter(event: MouseEvent<HTMLButtonElement>) {
    return event.detail === 0
      ? getPublicThemeRevealOrigin(event.currentTarget.getBoundingClientRect())
      : { x: event.clientX, y: event.clientY };
  }

  function handleContainerBlur(event: FocusEvent<HTMLDivElement>) {
    if (
      event.relatedTarget instanceof Node &&
      containerRef.current?.contains(event.relatedTarget)
    ) {
      return;
    }
    setIsOpen(false);
  }

  function handleOptionKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeAndRestoreFocus();
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectPreference(
        PUBLIC_COLOR_SCHEME_OPTIONS[index],
        getPublicThemeRevealOrigin(event.currentTarget.getBoundingClientRect())
      );
      return;
    }

    const nextIndex = nextPublicColorSchemeIndex(
      index,
      event.key,
      PUBLIC_COLOR_SCHEME_OPTIONS.length
    );
    if (nextIndex === index && !["Home", "End"].includes(event.key)) return;
    event.preventDefault();
    optionRefs.current[nextIndex]?.focus({ preventScroll: true });
  }

  return (
    <div
      className="shell-header-tool shell-header-tool--appearance shell-color-scheme-menu-wrap"
      onBlur={handleContainerBlur}
      ref={containerRef}
    >
      <button
        aria-controls={menuId}
        aria-describedby="shell-appearance-tooltip"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label={triggerLabel}
        className="shell-header-tool__button shell-color-scheme-trigger"
        data-public-color-scheme-trigger=""
        onClick={() => setIsOpen((current) => !current)}
        ref={triggerRef}
        type="button"
      >
        <PreferenceIcon aria-hidden="true" size={18} />
        <ChevronDown
          aria-hidden="true"
          className="shell-color-scheme-chevron"
          data-open={isOpen ? "true" : "false"}
          size={12}
        />
      </button>
      <span className="shell-header-tooltip" id="shell-appearance-tooltip" role="tooltip">
        {triggerLabel}
      </span>

      <div
        aria-label={messages.menuLabel}
        className="shell-color-scheme-menu"
        hidden={!isOpen}
        id={menuId}
        role="menu"
      >
        {optionEntries.map(({ Icon, label, option }, index) => {
          const isSelected = option === preference;
          return (
            <button
              data-public-color-scheme-option={option}
              aria-checked={isSelected}
              className="shell-color-scheme-option"
              key={option}
              onClick={(event) => selectPreference(option, pointerOrControlCenter(event))}
              onKeyDown={(event) => handleOptionKeyDown(event, index)}
              ref={(element) => {
                optionRefs.current[index] = element;
              }}
              role="menuitemradio"
              tabIndex={isSelected ? 0 : -1}
              type="button"
            >
              <Icon aria-hidden="true" size={17} />
              <span>{label}</span>
              <Check
                aria-hidden="true"
                className="shell-color-scheme-check"
                data-visible={isSelected ? "true" : "false"}
                size={16}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
