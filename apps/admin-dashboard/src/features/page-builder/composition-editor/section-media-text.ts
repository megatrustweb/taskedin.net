import { isSectionMediaText, type SectionMediaText } from "@taskedin/shared-types-validation";
import type { MediaFile } from "../../../lib/types";
import type { SectionEditorValue } from "./types";

export type SectionMediaFile = Pick<
  MediaFile,
  "id" | "altTextAr" | "altTextEn" | "captionAr" | "captionEn"
>;

export function selectedText(file: SectionMediaFile): SectionMediaText {
  const clean = (text?: string | null) => text?.replace(/[<>]/g, "").trim() ?? "";
  return {
    id: file.id,
    altTextAr: clean(file.altTextAr),
    altTextEn: clean(file.altTextEn),
    captionAr: clean(file.captionAr),
    captionEn: clean(file.captionEn)
  };
}

export function withMediaText(
  value: SectionEditorValue,
  picked?: SectionMediaText,
  editing = false
) {
  const existing = value.config.mediaText;
  const rows = isSectionMediaText(existing) ? existing : [];
  if (!picked && !rows.length) return value;
  const refs = new Set<string>();
  function collect(input: unknown) {
    if (!input || typeof input !== "object") return;
    for (const [key, child] of Object.entries(input)) {
      if (key === "mediaText") continue;
      if (/^(?:mediaId|.+MediaId)(?:En|Ar)?$/.test(key) && typeof child === "string")
        refs.add(child);
      else if (/^(?:mediaIds|.+MediaIds)$/.test(key) && Array.isArray(child)) {
        for (const id of child) if (typeof id === "string") refs.add(id);
      } else if (child && typeof child === "object") collect(child);
    }
  }
  collect(value);
  const previous = !editing && rows.find((row) => row.id === picked?.id);
  const mediaText = rows.filter((row) => refs.has(row.id) && row.id !== picked?.id);
  if (picked && refs.has(picked.id)) mediaText.push(previous || picked);
  if (!picked && rows.length === mediaText.length) return value;
  const config = { ...value.config };
  if (mediaText.length) config.mediaText = mediaText;
  else delete config.mediaText;
  return { ...value, config };
}
