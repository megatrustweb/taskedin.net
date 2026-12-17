import type { AdminMessageKey } from "../../../i18n/messages/catalog";
import { enWidgetsMessages } from "../../../i18n/messages/en/widgets";
import type { AdminTranslator } from "../../../i18n/translator";

function catalogueKey(prefix: string, value: string): AdminMessageKey | null {
  const key = `${prefix}.${value}`;
  return Object.prototype.hasOwnProperty.call(enWidgetsMessages, key)
    ? (key as AdminMessageKey)
    : null;
}

export function localizedWidgetConfigTitle(
  widgetKey: string,
  fallback: string,
  translator: AdminTranslator
) {
  const key = catalogueKey("widgets.config", widgetKey);
  return key ? translator.t(key) : fallback;
}

export function localizedWidgetFieldLabel(
  fieldKey: string,
  fallback: string,
  translator: AdminTranslator
) {
  const key = catalogueKey("widgets.field", fieldKey);
  return key ? translator.t(key) : fallback;
}

export function localizedAboutEditorTitle(
  preset: string,
  fallback: string,
  translator: AdminTranslator
) {
  const key = catalogueKey("widgets.about.title", preset);
  return key ? translator.t(key) : fallback;
}

export function localizedWidgetOption(value: string, translator: AdminTranslator) {
  const key = catalogueKey("widgets.style.value", value);
  return key ? translator.t(key) : value;
}

export function localizedWidgetCollectionLabel(
  collectionKey: string,
  part: "add" | "item" | "title",
  fallback: string,
  translator: AdminTranslator
) {
  const key = catalogueKey(`widgets.collection.${collectionKey}`, part);
  return key ? translator.t(key) : fallback;
}
