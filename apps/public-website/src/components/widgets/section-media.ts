import { isSectionMediaText } from "@taskedin/shared-types-validation/public-media-values";
import type { WidgetBlockProps } from "./widget-types";

// Use the same projection for the server and the isolated editor canvas.
// A text override can never add a file or change its address or MIME type.
export function withSectionMedia(input: Readonly<WidgetBlockProps>) {
  const text = input.widget.config.mediaText;
  if (!isSectionMediaText(text) || !text.length) return input;
  const mediaById = new Map(input.mediaById);
  for (const row of text) {
    const current = mediaById.get(row.id);
    if (current) mediaById.set(row.id, { ...current, ...row });
  }
  return { ...input, mediaById };
}
