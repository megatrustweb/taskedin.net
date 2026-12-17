"use client";

import { Check, Languages, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode
} from "react";

import { GlobalTooltip } from "../../../components/global-tooltip";
import type { AdminColorSchemePreference } from "../../../components/shell/admin-color-scheme";
import { useAdminColorScheme } from "../../../components/shell/admin-color-scheme-provider";
import { EditorIconButton } from "./section-list";
import type { PreviewColorScheme } from "./use-preview-bridge";

export const PREVIEW_APPEARANCE_OPTIONS = ["admin", "light", "dark"] as const;

export type PreviewAppearanceSelection = (typeof PREVIEW_APPEARANCE_OPTIONS)[number];

export interface PreviewAppearanceMessages {
  menuLabel: string;
  optionLabels: Readonly<Record<PreviewAppearanceSelection, string>>;
  triggerLabel(selectionLabel: string): string;
}

const selectionIcons: Readonly<Record<PreviewAppearanceSelection, LucideIcon>> = {
  admin: Monitor,
  light: Sun,
  dark: Moon
};

export function resolvePreviewColorScheme(
  selection: PreviewAppearanceSelection,
  adminPreference: AdminColorSchemePreference
): PreviewColorScheme {
  return selection === "admin" ? adminPreference : selection;
}

export function nextPreviewAppearanceIndex(currentIndex: number, key: string, optionCount: number) {
  if (optionCount <= 0) return currentIndex;
  if (key === "Home") return 0;
  if (key === "End") return optionCount - 1;
  if (key === "ArrowDown") return (currentIndex + 1) % optionCount;
  if (key === "ArrowUp") return (currentIndex - 1 + optionCount) % optionCount;
  return currentIndex;
}

export function usePreviewAppearance() {
  const { preference: adminPreference } = useAdminColorScheme();
  const [selection, setSelection] = useState<PreviewAppearanceSelection>("admin");
  return {
    colorScheme: resolvePreviewColorScheme(selection, adminPreference),
    selection,
    setSelection
  };
}

export function PreviewToolbarControls({
  appearanceMessages,
  appearanceSelection,
  children,
  languageLabel,
  onAppearanceSelectionChange,
  onLanguageToggle
}: Readonly<{
  appearanceMessages: PreviewAppearanceMessages;
  appearanceSelection: PreviewAppearanceSelection;
  children: ReactNode;
  languageLabel: string;
  onAppearanceSelectionChange: (selection: PreviewAppearanceSelection) => void;
  onLanguageToggle: () => void;
}>) {
  return (
    <div className="visual-preview-controls">
      <EditorIconButton
        className="visual-preview-language-toggle"
        icon={<Languages aria-hidden size={18} />}
        label={languageLabel}
        onClick={onLanguageToggle}
      />
      <PreviewAppearanceControl
        messages={appearanceMessages}
        onSelectionChange={onAppearanceSelectionChange}
        selection={appearanceSelection}
      />
      {children}
    </div>
  );
}

export function PreviewAppearanceControl({
  messages,
  onSelectionChange,
  selection
}: Readonly<{
  messages: PreviewAppearanceMessages;
  onSelectionChange: (selection: PreviewAppearanceSelection) => void;
  selection: PreviewAppearanceSelection;
}>) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedIndex = PREVIEW_APPEARANCE_OPTIONS.indexOf(selection);
  const [focusedIndex, setFocusedIndex] = useState(selectedIndex);
  const menuId = `preview-appearance-${useId().replaceAll(":", "")}`;
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const SelectionIcon = selectionIcons[selection];
  const triggerLabel = messages.triggerLabel(messages.optionLabels[selection]);
  const optionEntries = useMemo(
    () =>
      PREVIEW_APPEARANCE_OPTIONS.map((option) => ({
        Icon: selectionIcons[option],
        label: messages.optionLabels[option],
        option
      })),
    [messages]
  );

  useEffect(() => {
    if (!isOpen) return;
    setFocusedIndex(selectedIndex);
    optionRefs.current[selectedIndex]?.focus();
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [isOpen, selectedIndex]);

  function closeAndRestoreFocus() {
    setIsOpen(false);
    triggerRef.current?.focus();
  }

  function select(nextSelection: PreviewAppearanceSelection) {
    onSelectionChange(nextSelection);
    closeAndRestoreFocus();
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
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
      select(PREVIEW_APPEARANCE_OPTIONS[index]);
      return;
    }
    const nextIndex = nextPreviewAppearanceIndex(
      index,
      event.key,
      PREVIEW_APPEARANCE_OPTIONS.length
    );
    if (nextIndex === index && !["Home", "End"].includes(event.key)) return;
    event.preventDefault();
    setFocusedIndex(nextIndex);
    optionRefs.current[nextIndex]?.focus();
  }

  return (
    <div
      className="admin-color-scheme-menu-wrap visual-preview-appearance"
      onBlur={handleBlur}
      ref={containerRef}
    >
      <GlobalTooltip content={triggerLabel} disabled={isOpen}>
        <button
          aria-controls={menuId}
          aria-expanded={isOpen}
          aria-haspopup="menu"
          aria-label={triggerLabel}
          className="admin-color-scheme-trigger visual-preview-appearance__trigger"
          data-preview-appearance-trigger=""
          onClick={() => {
            if (!isOpen) setFocusedIndex(selectedIndex);
            setIsOpen((current) => !current);
          }}
          ref={triggerRef}
          type="button"
        >
          <SelectionIcon aria-hidden size={18} />
        </button>
      </GlobalTooltip>
      <div
        aria-label={messages.menuLabel}
        className="admin-color-scheme-menu visual-preview-appearance__menu"
        hidden={!isOpen}
        id={menuId}
        role="menu"
      >
        {optionEntries.map(({ Icon, label, option }, index) => (
          <button
            aria-checked={option === selection}
            className="admin-color-scheme-option"
            data-preview-appearance-option={option}
            key={option}
            onClick={() => select(option)}
            onKeyDown={(event) => handleOptionKeyDown(event, index)}
            ref={(element) => {
              optionRefs.current[index] = element;
            }}
            role="menuitemradio"
            tabIndex={index === focusedIndex ? 0 : -1}
            type="button"
          >
            <Icon aria-hidden size={17} />
            <span>{label}</span>
            <Check
              aria-hidden
              className="admin-color-scheme-check"
              data-visible={option === selection ? "true" : "false"}
              size={16}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
