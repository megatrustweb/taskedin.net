import { LocalizedField } from "../../../../components/localized-field";
import { useOptionalAdminI18n } from "../../../../i18n/admin-i18n-provider";
import type { JsonObject } from "../../../../lib/types";
import type { WidgetEditorValue } from "../types";

type NestedField = "monthlyLabel" | "yearlyLabel" | "mediaAlt";

// Existing pricing sections may keep the labels inside billing or override them per language.
export function nestedTextBinding(content: JsonObject, field: NestedField) {
  const artwork = field === "mediaAlt";
  const group = artwork ? "visual" : "billing";
  const key = artwork ? "alt" : field;
  const source = content[group];
  const nested = source && typeof source === "object" && !Array.isArray(source) ? source : {};
  const rootValue = content[key];
  const useRoot =
    !artwork &&
    ((typeof rootValue === "string" && rootValue.trim() !== "") || !Object.hasOwn(nested, key));
  const current = useRoot ? rootValue : nested[key];
  return {
    value: typeof current === "string" ? current : "",
    update: (next: string) =>
      useRoot ? { ...content, [key]: next } : { ...content, [group]: { ...nested, [key]: next } }
  };
}

export function HomeNestedText({
  field,
  value,
  onChange
}: Readonly<{
  field: NestedField;
  value: WidgetEditorValue;
  onChange: (next: WidgetEditorValue) => void;
}>) {
  const { locale, t } = useOptionalAdminI18n();
  const ar = nestedTextBinding(value.contentAr, field);
  const en = nestedTextBinding(value.contentEn, field);
  return (
    <LocalizedField
      initialLanguage={locale}
      label={t(`widgets.field.${field}`)}
      value={{ ar: ar.value, en: en.value }}
      onChange={(language, text) =>
        onChange(
          language === "ar"
            ? { ...value, contentAr: ar.update(text) }
            : { ...value, contentEn: en.update(text) }
        )
      }
    />
  );
}
