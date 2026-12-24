import { describe, expect, it } from "vitest";
import { selectedText, withMediaText } from "./section-media-text";
import type { SectionEditorValue } from "./types";

const text = selectedText({
  id: "asset",
  altTextAr: "  بديل ",
  captionEn: "Caption",
  captionAr: null
});
const initial: SectionEditorValue = { status: "DRAFT", contentAr: {}, contentEn: {}, config: {} };
describe("per-section media text", () => {
  it("copies both languages as part of one selection without touching the library", () => {
    const section = { ...initial, contentEn: { benefits: [{ iconMediaId: "asset" }] } };
    const picked = withMediaText(section, text);
    expect(picked.config.mediaText).toEqual([
      { id: "asset", altTextAr: "بديل", altTextEn: "", captionAr: "", captionEn: "Caption" }
    ]);
    const custom = withMediaText(picked, { ...text, captionAr: "صورة" }, true);
    expect(custom.config.mediaText).toEqual([{ ...text, captionAr: "صورة" }]);
    expect(withMediaText(custom, text).config.mediaText).toEqual(custom.config.mediaText);
    expect(picked.config.mediaText).toEqual([text]);
    expect(section.config).toEqual({});
    expect(withMediaText({ ...picked, contentEn: {} }).config).toEqual({});
  });
  it("keeps the other language until the last reference is replaced", () => {
    const other = selectedText({ id: "second", captionEn: "Other" });
    const picked = withMediaText(
      {
        ...initial,
        config: {
          mediaId: "second",
          localizedImages: [{ path: ["mediaId"], mediaIdAr: "asset", mediaIdEn: "second" }]
        }
      },
      text
    );
    const localized = withMediaText(picked, other);
    expect(localized.config.mediaText).toEqual([text, other]);
    expect(withMediaText(localized)).toBe(localized);
    expect(
      withMediaText({ ...localized, config: { ...localized.config, localizedImages: [] } }).config
        .mediaText
    ).toEqual([other]);
  });
});
