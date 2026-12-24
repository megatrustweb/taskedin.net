import type { SectionMediaText } from "@taskedin/shared-types-validation";
import { withMediaText } from "./section-media-text";
import { Link2 } from "lucide-react";
import { createContext, useContext, useRef } from "react";
import { useFieldLanguage } from "../../../components/preview-field-language";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import {
  imageForField,
  updateImage,
  withImageChange,
  type ImageChange
} from "./localized-image-state";
import type { SectionEditorValue } from "./types";
import styles from "./localized-image-control.module.css";

type ImageContext = {
  config: SectionEditorValue["config"];
  select: (text: SectionMediaText, write: () => void) => void;
  updateText: (text: SectionMediaText) => void;
  commit: (change: ImageChange, writeShared: () => void) => void;
};
export const SectionImages = createContext<ImageContext | null>(null);

// A nested picker writes through its existing row serializer. Include the matching
// overrides in that same section edit, so Undo and Redo each restore both values.
export function useSectionImages(
  value: SectionEditorValue,
  onChange: (next: SectionEditorValue) => void
) {
  const pending = useRef<ImageChange | undefined>(undefined);
  const selected = useRef<SectionMediaText | undefined>(undefined);
  const context: ImageContext = {
    select(text, write) {
      selected.current = text;
      try {
        write();
      } finally {
        selected.current = undefined;
      }
    },
    updateText(text) {
      onChange(withMediaText(value, text, true));
    },
    config: value.config,
    commit(change, writeShared) {
      pending.current = change;
      try {
        writeShared();
      } finally {
        pending.current = undefined;
      }
    }
  };
  return {
    context,
    onChange: (next: SectionEditorValue) =>
      onChange(withMediaText(withImageChange(value, next, pending.current), selected.current))
  };
}

export function useLocalizedImage(
  label: string,
  path: readonly string[],
  shared: string,
  write: (id: string) => void
) {
  const context = useContext(SectionImages);
  const { locale, t } = useOptionalAdminI18n();
  const [language, setLanguage] = useFieldLanguage(locale);
  if (!context) return { value: shared, onChange: write };
  const entry = imageForField(context.config, path);
  const selected = language === "ar" ? entry?.mediaIdAr : entry?.mediaIdEn;
  const value = entry ? (selected ?? "") : shared;
  const fallback = shared || entry?.mediaIdEn || entry?.mediaIdAr || "";
  const share = t(entry ? "widgets.image.useForBoth" : "widgets.image.shared");
  return {
    value,
    onChange(id: string) {
      if (!entry) return write(id);
      const next = updateImage(entry, language, id);
      context.commit({ path, entry: next }, () => write(next.mediaIdEn || next.mediaIdAr || ""));
    },
    controls: (
      <div
        className={styles.controls}
        role="group"
        aria-label={label}
        data-history-language={entry ? language : undefined}
      >
        <button
          type="button"
          aria-pressed={!entry}
          aria-label={share}
          title={share}
          onClick={() => {
            if (entry) context.commit({ path }, () => write(selected || fallback));
          }}
        >
          <Link2 aria-hidden size={14} />
          {t("widgets.image.shared")}
        </button>
        {(["en", "ar"] as const).map((code) => {
          const text = t(code === "en" ? "widgets.image.english" : "widgets.image.arabic");
          return (
            <button
              type="button"
              key={code}
              aria-label={text}
              title={text}
              aria-pressed={Boolean(entry && language === code)}
              onClick={() => {
                setLanguage(code);
                if (entry) return;
                const next = {
                  path: [...path],
                  ...(shared ? { mediaIdEn: shared, mediaIdAr: shared } : {})
                };
                context.commit({ path, entry: next }, () => write(shared));
              }}
            >
              {code.toUpperCase()}
            </button>
          );
        })}
        {entry && !selected && fallback ? (
          <small className="muted">{t("widgets.image.fallback")}</small>
        ) : null}
      </div>
    )
  };
}
