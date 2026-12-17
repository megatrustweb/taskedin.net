import type { JsonObject, JsonValue } from "../../lib/types";
import type { CtaFieldBindings } from "../cta/destination-picker-state";

export type PolicyEditorValue = {
  config: JsonObject;
  contentAr: JsonObject;
  contentEn: JsonObject;
};

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

export function writePolicySetting<Value extends PolicyEditorValue>(
  value: Value,
  key: string,
  next: JsonValue
): Value {
  return {
    ...value,
    config: {
      ...value.config,
      policy: { ...objectValue(value.config.policy), [key]: next }
    }
  };
}

export function writePolicyLocalizedField<Value extends PolicyEditorValue>(
  value: Value,
  key: string,
  language: "ar" | "en",
  next: JsonValue
): Value {
  const target = language === "ar" ? "contentAr" : "contentEn";
  return { ...value, [target]: { ...value[target], [key]: next } };
}

export function writePolicySharedContentField<Value extends PolicyEditorValue>(
  value: Value,
  key: string,
  next: JsonValue
): Value {
  return {
    ...value,
    contentAr: { ...value.contentAr, [key]: next },
    contentEn: { ...value.contentEn, [key]: next }
  };
}

export function writePolicySharedDestination<Value extends PolicyEditorValue>(
  value: Value,
  destination: CtaFieldBindings
): Value {
  const writeDestination = (content: JsonObject): JsonObject => {
    const next = { ...content };
    for (const key of ["actionPageId", "actionLink", "actionExternalLinkKey"]) {
      delete next[key];
    }
    if (destination.pageId) next.actionPageId = destination.pageId;
    if (destination.link) next.actionLink = destination.link;
    if (destination.externalLinkKey) {
      next.actionExternalLinkKey = destination.externalLinkKey;
    }
    return next;
  };
  return {
    ...value,
    contentAr: writeDestination(value.contentAr),
    contentEn: writeDestination(value.contentEn)
  };
}
