import type { JsonValue } from "../../lib/types";

// A space or newline at the end of a controlled field is often the next word in progress.
export function draftText(value: JsonValue | undefined) {
  return typeof value === "string" ? value : "";
}

export function referenceValue(value: JsonValue | undefined) {
  return draftText(value).trim();
}
