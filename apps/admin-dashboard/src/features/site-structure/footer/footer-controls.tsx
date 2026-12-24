"use client";

import { ArrowDown, ArrowUp, X } from "lucide-react";
import { LocalizedField } from "../../../components/localized-field";
import { TableIconButton } from "../../../components/data-table/admin-data-table";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type {
  ExternalLink,
  JsonObject,
  JsonValue,
  MediaFile,
  NavigationItem
} from "../../../lib/types";
import type { FooterDocuments, FooterLanguage, FooterPath } from "./footer-state";
import { readFooterPath, writeFooterPath } from "./footer-state";
import styles from "../structure.module.css";

export interface FooterEditorContext {
  documents: FooterDocuments;
  language: FooterLanguage;
  onLanguageChange: (language: FooterLanguage) => void;
  onChange: (value: FooterDocuments) => void;
  navigation: NavigationItem[];
  links: ExternalLink[];
  canReadMedia: boolean;
  onSelectMedia?: (item: MediaFile) => void;
}

export function footerUpdate(
  context: FooterEditorContext,
  path: FooterPath,
  value: JsonValue | undefined
) {
  context.onChange(writeFooterPath(context.documents, context.language, path, value));
}

export function FooterText({
  context,
  path,
  label,
  localized = true,
  multiline = false,
  required = false
}: Readonly<{
  context: FooterEditorContext;
  path: FooterPath;
  label: string;
  localized?: boolean;
  multiline?: boolean;
  required?: boolean;
}>) {
  const value = readFooterPath(context.documents[context.language], path);
  const object = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const pair =
    typeof value === "string"
      ? { ar: context.language === "ar" ? value : "", en: context.language === "en" ? value : "" }
      : {
          ar: typeof object.ar === "string" ? object.ar : "",
          en: typeof object.en === "string" ? object.en : ""
        };
  return (
    <LocalizedField
      id={`footer-${path.join("-")}`}
      label={label}
      value={pair}
      language={context.language}
      onLanguageChange={context.onLanguageChange}
      kind={multiline ? "textarea" : "text"}
      maxLength={context.documents[context.language].version === 1 ? 500 : 10000}
      rows={multiline ? 5 : undefined}
      required={required}
      onChange={(language, next) =>
        footerUpdate(
          context,
          path,
          localized || typeof value === "object"
            ? { ar: "", en: "", ...object, [language]: next }
            : next
        )
      }
    />
  );
}

export function FooterRowActions({
  name,
  index,
  count,
  onMove,
  onRemove
}: Readonly<{
  name: string;
  index: number;
  count: number;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}>) {
  const { t } = useAdminI18n();
  return (
    <div className={styles.controls}>
      <TableIconButton
        icon={<ArrowUp aria-hidden size={16} />}
        label={t("structure.moveUp", { name })}
        disabled={index === 0}
        onClick={() => onMove(-1)}
      />
      <TableIconButton
        icon={<ArrowDown aria-hidden size={16} />}
        label={t("structure.moveDown", { name })}
        disabled={index === count - 1}
        onClick={() => onMove(1)}
      />
      <TableIconButton
        icon={<X aria-hidden size={16} />}
        label={t("structure.remove", { name })}
        onClick={onRemove}
      />
    </div>
  );
}

export function footerRowName(row: JsonObject, language: FooterLanguage, fallback: string): string {
  const candidate = row.title ?? row[language === "ar" ? "labelAr" : "labelEn"] ?? row.label;
  if (typeof candidate === "string") return candidate || fallback;
  if (candidate && typeof candidate === "object" && !Array.isArray(candidate))
    return String(candidate[language] || fallback);
  return fallback;
}
