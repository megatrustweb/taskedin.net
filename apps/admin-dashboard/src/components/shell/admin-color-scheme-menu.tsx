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

import { GlobalTooltip } from "../global-tooltip";
import {
  ADMIN_COLOR_SCHEME_OPTIONS,
  getAdminThemeRevealOrigin,
  type AdminColorSchemePreference,
  type AdminThemeRevealOrigin
} from "./admin-color-scheme";
import { useAdminColorScheme } from "./admin-color-scheme-provider";

export interface AdminColorSchemeMenuMessages {
  menuLabel: string;
  optionLabels: Readonly<Record<AdminColorSchemePreference, string>>;
  triggerLabel(modeLabel: string): string;
}

export const EN_ADMIN_COLOR_SCHEME_MESSAGES: AdminColorSchemeMenuMessages = Object.freeze({
  menuLabel: "Appearance",
  optionLabels: {
    light: "Light",
    dark: "Dark",
    system: "System"
  },
  triggerLabel: (modeLabel: string) => `Current appearance: ${modeLabel}. Choose display mode`
});

const preferenceIcons: Readonly<Record<AdminColorSchemePreference, LucideIcon>> = {
  light: Sun,
  dark: Moon,
  system: Monitor
};

export function nextAdminColorSchemeIndex(currentIndex: number, key: string, optionCount: number) {
  if (optionCount <= 0) return currentIndex;
  if (key === "Home") return 0;
  if (key === "End") return optionCount - 1;
  if (key === "ArrowDown") return (currentIndex + 1) % optionCount;
  if (key === "ArrowUp") return (currentIndex - 1 + optionCount) % optionCount;
  return currentIndex;
}

export function AdminColorSchemeMenu({
  messages
}: Readonly<{ messages: AdminColorSchemeMenuMessages }>) {
  const { preference, setPreference } = useAdminColorScheme();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = ADMIN_COLOR_SCHEME_OPTIONS.indexOf(preference);
  const PreferenceIcon = preferenceIcons[preference];
  const triggerLabel = messages.triggerLabel(messages.optionLabels[preference]);
  const menuId = "admin-color-scheme-menu";

  const optionEntries = useMemo(
    () =>
      ADMIN_COLOR_SCHEME_OPTIONS.map((option) => ({
        Icon: preferenceIcons[option],
        label: messages.optionLabels[option],
        option
      })),
    [messages]
  );

  useEffect(() => {
    if (!isOpen) return;
    optionRefs.current[selectedIndex]?.focus();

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
    triggerRef.current?.focus();
  }

  function selectPreference(option: AdminColorSchemePreference, origin: AdminThemeRevealOrigin) {
    setPreference(option, origin);
    closeAndRestoreFocus();
  }

  function pointerOrControlCenter(event: MouseEvent<HTMLButtonElement>) {
    return event.detail === 0
      ? getAdminThemeRevealOrigin(event.currentTarget.getBoundingClientRect())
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
        ADMIN_COLOR_SCHEME_OPTIONS[index],
        getAdminThemeRevealOrigin(event.currentTarget.getBoundingClientRect())
      );
      return;
    }

    const nextIndex = nextAdminColorSchemeIndex(
      index,
      event.key,
      ADMIN_COLOR_SCHEME_OPTIONS.length
    );
    if (nextIndex === index && !["Home", "End"].includes(event.key)) return;
    event.preventDefault();
    optionRefs.current[nextIndex]?.focus();
  }

  return (
    <div className="admin-color-scheme-menu-wrap" onBlur={handleContainerBlur} ref={containerRef}>
      <GlobalTooltip content={triggerLabel} disabled={isOpen}>
        <button
          aria-controls={menuId}
          aria-expanded={isOpen}
          aria-haspopup="menu"
          aria-label={triggerLabel}
          className="admin-color-scheme-trigger"
          data-admin-color-scheme-trigger=""
          onClick={() => setIsOpen((current) => !current)}
          ref={triggerRef}
          type="button"
        >
          <PreferenceIcon aria-hidden="true" size={18} />
          <ChevronDown
            aria-hidden="true"
            className={`admin-color-scheme-chevron${isOpen ? " open" : ""}`}
            size={13}
          />
        </button>
      </GlobalTooltip>

      <div
        aria-label={messages.menuLabel}
        className="admin-color-scheme-menu"
        hidden={!isOpen}
        id={menuId}
        role="menu"
      >
        {optionEntries.map(({ Icon, label, option }, index) => {
          const isSelected = option === preference;
          return (
            <button
              data-admin-color-scheme-option={option}
              aria-checked={isSelected}
              className="admin-color-scheme-option"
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
                className="admin-color-scheme-check"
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
