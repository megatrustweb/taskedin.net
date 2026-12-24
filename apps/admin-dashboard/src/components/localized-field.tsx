"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ComponentProps,
  type ComponentType,
  type ReactNode
} from "react";
import egyptFlag from "../../public/flags/egypt.png";
import ukFlag from "../../public/flags/united-kingdom.png";
import { useEditorTargetRegistration } from "../features/editor-safety/editor-target-registry";
import { useOptionalAdminI18n } from "../i18n/admin-i18n-provider";
import { FormattedTextEditor } from "./formatted-text-editor";
import { useFieldLanguage } from "./preview-field-language";
import { RichTextEditor } from "./rich-text-editor";
import { Field, TextInput, TextareaInput } from "./ui";

export type LocalizedFieldLanguage = "ar" | "en";
export const InitialFieldLanguage = createContext<LocalizedFieldLanguage>("en");
export type LocalizedFieldValue = Record<LocalizedFieldLanguage, string>;
export type LocalizedFieldKind = "text" | "textarea" | "formattedText" | "richText";

const languageMeta = {
  ar: {
    direction: "rtl" as const,
    bundledFlag: egyptFlag,
    flagSrc: "/flags/egypt.png"
  },
  en: {
    direction: "ltr" as const,
    bundledFlag: ukFlag,
    flagSrc: "/flags/united-kingdom.png"
  }
};

export function nextLocalizedFieldLanguage(
  language: LocalizedFieldLanguage
): LocalizedFieldLanguage {
  return language === "en" ? "ar" : "en";
}

export function LocalizedLanguageSelect({
  language,
  label,
  onChange,
  otherLanguageHasError = false
}: Readonly<{
  language: LocalizedFieldLanguage;
  label: string;
  onChange: (language: LocalizedFieldLanguage) => void;
  otherLanguageHasError?: boolean;
}>) {
  const { t } = useOptionalAdminI18n();
  const nextLanguage = nextLocalizedFieldLanguage(language);
  const nextLanguageLabel = t(
    nextLanguage === "ar" ? "common.localized.language.arabic" : "common.localized.language.english"
  );
  const flagLabel = t(
    language === "ar" ? "common.localized.region.egypt" : "common.localized.region.unitedKingdom"
  );

  return (
    <button
      aria-label={t("common.localized.switch", { label, language: nextLanguageLabel })}
      className="localized-language-select"
      data-history-language={language}
      data-language-segment="centered"
      data-other-language-error={otherLanguageHasError ? "true" : undefined}
      onClick={() => onChange(nextLanguage)}
      type="button"
    >
      <img
        alt=""
        className="localized-language-select__flag"
        height={16}
        src={languageMeta[language].flagSrc}
        onError={({ currentTarget }) => {
          const { bundledFlag, flagSrc } = languageMeta[language];
          if (currentTarget.getAttribute("src") === flagSrc) currentTarget.src = bundledFlag.src;
        }}
        title={flagLabel}
        width={24}
      />
      <span className="localized-language-select__code">{language.toUpperCase()}</span>
      {otherLanguageHasError ? (
        <span
          aria-label={t("common.localized.issueIn", { language: nextLanguageLabel })}
          className="localized-language-select__error"
          role="img"
        >
          !
        </span>
      ) : null}
    </button>
  );
}

export function LocalizedField({
  direction = "content",
  hint,
  error,
  errors,
  initialLanguage,
  id,
  insertImage,
  kind = "text",
  label,
  language: controlledLanguage,
  maxLength,
  onChange,
  onLanguageChange,
  richTextEditor: RichEditor = RichTextEditor,
  required,
  rows,
  value
}: Readonly<{
  direction?: "content" | "ltr";
  hint?: string;
  error?: string;
  errors?: Partial<Record<LocalizedFieldLanguage, string>>;
  initialLanguage?: LocalizedFieldLanguage;
  insertImage?: ComponentProps<typeof RichTextEditor>["insertImage"];
  id?: string;
  kind?: LocalizedFieldKind;
  label: string;
  language?: LocalizedFieldLanguage;
  maxLength?: number;
  onChange: (language: LocalizedFieldLanguage, value: string) => void;
  onLanguageChange?: (language: LocalizedFieldLanguage) => void;
  richTextEditor?: ComponentType<ComponentProps<typeof RichTextEditor>>;
  required?: boolean;
  rows?: number;
  value: LocalizedFieldValue;
}>) {
  const { t } = useOptionalAdminI18n();
  const initial = useContext(InitialFieldLanguage);
  const [uncontrolledLanguage, setUncontrolledLanguage] = useFieldLanguage(
    initialLanguage ?? initial
  );
  const language = controlledLanguage ?? uncontrolledLanguage;
  const visibleError = errors?.[language] ?? error;
  const nextLanguage = nextLocalizedFieldLanguage(language);
  const meta = languageMeta[language];
  const inputDirection = direction === "ltr" ? "ltr" : meta.direction;
  const controlId = id ? `${id}-${language}` : undefined;
  const errorId = visibleError && controlId ? `${controlId}-error` : undefined;
  const languageLabel = t(
    language === "ar" ? "common.localized.language.arabic" : "common.localized.language.english"
  );
  const changeLanguage = useCallback(
    (next: LocalizedFieldLanguage) => {
      if (controlledLanguage === undefined) setUncontrolledLanguage(next);
      onLanguageChange?.(next);
    },
    [controlledLanguage, onLanguageChange, setUncontrolledLanguage]
  );
  const target = useMemo(
    () =>
      id
        ? {
            activate: (requestedLanguage?: LocalizedFieldLanguage) =>
              activateLocalizedFieldTarget({
                baseId: id,
                currentLanguage: language,
                language: requestedLanguage,
                onLanguageChange: changeLanguage
              })
          }
        : null,
    [changeLanguage, id, language]
  );
  useEditorTargetRegistration(id ?? "", target);
  const languageSelect: ReactNode = (
    <LocalizedLanguageSelect
      language={language}
      label={label}
      onChange={changeLanguage}
      otherLanguageHasError={Boolean(errors?.[nextLanguage])}
    />
  );

  if (kind === "richText") {
    return (
      <RichEditor
        key={insertImage ? language : undefined}
        insertImage={insertImage}
        direction={inputDirection}
        error={visibleError}
        id={controlId}
        label={label}
        onChange={(next) => onChange(language, next)}
        toolbarEnd={languageSelect}
        value={value[language]}
      />
    );
  }

  if (kind === "formattedText") {
    return (
      <FormattedTextEditor
        rows={rows}
        maxLength={maxLength}
        direction={inputDirection}
        error={visibleError}
        hint={hint}
        id={controlId}
        label={label}
        onChange={(next) => onChange(language, next)}
        toolbarEnd={languageSelect}
        value={value[language]}
      />
    );
  }

  return (
    <Field
      className="localized-field-frame"
      error={visibleError}
      errorId={errorId}
      hint={hint}
      htmlFor={controlId}
      label={label}
    >
      <div className={`localized-field localized-field--${kind}`}>
        {kind === "textarea" ? (
          <TextareaInput
            maxLength={maxLength}
            aria-describedby={errorId}
            aria-invalid={Boolean(visibleError) || undefined}
            aria-label={t("common.localized.input", { label, language: languageLabel })}
            dir={inputDirection}
            id={controlId}
            onChange={(event) => onChange(language, event.target.value)}
            required={required}
            rows={rows ?? 4}
            value={value[language]}
          />
        ) : (
          <TextInput
            maxLength={maxLength}
            aria-describedby={errorId}
            aria-invalid={Boolean(visibleError) || undefined}
            aria-label={t("common.localized.input", { label, language: languageLabel })}
            dir={inputDirection}
            id={controlId}
            onChange={(event) => onChange(language, event.target.value)}
            required={required}
            value={value[language]}
          />
        )}
        {languageSelect}
      </div>
    </Field>
  );
}

type LocalizedFocusableControl = Pick<
  HTMLElement,
  "focus" | "removeAttribute" | "scrollIntoView" | "setAttribute"
>;

export async function activateLocalizedFieldTarget({
  baseId,
  currentLanguage,
  language = currentLanguage,
  onLanguageChange,
  resolveControl = defaultResolveControl,
  waitForMount = waitForEditorMount
}: {
  baseId: string;
  currentLanguage: LocalizedFieldLanguage;
  language?: LocalizedFieldLanguage;
  onLanguageChange: (language: LocalizedFieldLanguage) => void;
  resolveControl?: (id: string) => LocalizedFocusableControl | null | undefined;
  waitForMount?: () => Promise<void>;
}): Promise<boolean> {
  if (language !== currentLanguage) onLanguageChange(language);
  await waitForMount();
  const control = resolveControl(`${baseId}-${language}`);
  if (!control) return false;

  const reducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  control.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
  control.focus({ preventScroll: true });
  control.setAttribute("data-editor-error-highlight", "true");
  if (!reducedMotion && typeof control.removeAttribute === "function") {
    window.setTimeout(() => control.removeAttribute("data-editor-error-highlight"), 1_800);
  }
  return true;
}

function defaultResolveControl(id: string): HTMLElement | null {
  return typeof document === "undefined" ? null : document.getElementById(id);
}

async function waitForEditorMount(): Promise<void> {
  await new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => resolve());
    else setTimeout(resolve, 0);
  });
}
