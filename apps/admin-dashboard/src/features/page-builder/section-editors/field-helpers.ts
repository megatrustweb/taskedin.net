import {
  isManagedHighlightTextField,
  isManagedRotatingTextField,
  TASKEDIN_HIGHLIGHT_INPUT_HINT,
  TASKEDIN_ROTATION_INPUT_HINT
} from "@taskedin/shared-types-validation";

import type { JsonValue } from "../../../lib/types";
import { createAdminTranslator, type AdminTranslator } from "../../../i18n/translator";
import type { FieldConfig } from "./types";

export function sectionTextKind(key: string) {
  if (/(?:title|heading)(?:Override)?$/i.test(key)) return "textarea";
  if (key === "description") return "formattedText";
  if (/description(?:Override)?$/i.test(key)) return "textarea";
  return "text";
}

export function sectionTextRows(key: string) {
  return sectionTextKind(key) === "textarea" ? 3 : 5;
}

export function managedTextInputHintForField(
  fieldKey: string,
  kind: string,
  translator: AdminTranslator = createAdminTranslator("en")
) {
  if (kind === "richText") return undefined;
  const hints = [
    isManagedRotatingTextField(fieldKey)
      ? translator.locale === "en"
        ? TASKEDIN_ROTATION_INPUT_HINT
        : translator.t("widgets.hints.rotation")
      : null,
    isManagedHighlightTextField(fieldKey)
      ? translator.locale === "en"
        ? TASKEDIN_HIGHLIGHT_INPUT_HINT
        : translator.t("widgets.hints.highlight")
      : null
  ].filter((hint): hint is string => Boolean(hint));
  return hints.length > 0 ? hints.join("\n\n") : undefined;
}

export function getConfiguredFieldValue(field: FieldConfig, current: JsonValue | undefined) {
  if (field.kind === "number" && typeof current === "string" && /^\d+$/.test(current)) {
    return Number(current);
  }
  return current === undefined ? field.defaultValue : current;
}
