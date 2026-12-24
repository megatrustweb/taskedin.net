import { describe, expect, it } from "vitest";
import {
  articleAsset,
  figureLimit,
  figureAssets,
  insertFigure,
  insertRows,
  mediaCount,
  replaceRow,
  moveFigure,
  readArticleBody,
  removeFigure,
  reuseFigureImage,
  splitArticleText,
  updateFigure
} from "./article-body";

describe("article images and following text", () => {
  it("keeps the selected language for image/video companions and authored text when sharing", () => {
    const media = {
      id: "img",
      variants: [],
      mimeType: "image/webp" as const,
      url: "/uploads/img.webp",
      altTextAr: "وصف",
      altTextEn: "Description",
      captionAr: "شرح",
      captionEn: "Caption"
    };
    const body = readArticleBody({ html: "" });
    const selected = articleAsset(media, "ar");
    const other = articleAsset(media, "en");
    expect(selected).toEqual({ mediaId: "img", alt: "وصف", caption: "شرح" });
    expect(insertRows(body, 0, 0, [{ mediaId: "first" }, selected]).figures[0].companions).toEqual([
      selected
    ]);
    expect(reuseFigureImage(body, 0, "img", 0, other).figures[0]).toEqual(other);
    expect(
      reuseFigureImage({ ...body, figures: [{ mediaId: "a", alt: "Custom" }] }, 0, "img", 0, other)
        .figures[0]
    ).toMatchObject({ alt: "Custom", caption: "Caption" });
  });
  it("inserts multiple rows at one caret without duplicating the following paragraphs", () => {
    const body = readArticleBody({
      html: "left right",
      figures: [{ mediaId: "original", html: "final" }]
    });
    const next = insertRows(body, 0, 5, ["a", "b", "c", "d", "e", "f"]);
    expect(body.html).toBe("left right");
    expect(next).toEqual({
      html: "left ",
      figures: [
        { mediaId: "a", companions: [{ mediaId: "b" }, { mediaId: "c" }, { mediaId: "d" }] },
        { mediaId: "e", companions: [{ mediaId: "f" }], html: "right" },
        { mediaId: "original", html: "final" }
      ]
    });
    expect(mediaCount(next)).toBe(7);
    expect(removeFigure(removeFigure(next, 0), 0)).toEqual(body);
    expect(insertRows(body, 0, 0, Array(figureLimit).fill("a"))).toBe(body);
  });

  it("promotes a companion with its metadata and preserves localized prose", () => {
    const body = readArticleBody({
      html: "opening",
      figures: [
        {
          mediaId: "a",
          alt: "A",
          html: "after",
          companions: [{ mediaId: "b", alt: "B", caption: "شرح", html: "ignored", src: "ignored" }]
        }
      ]
    });
    const row = figureAssets(body.figures[0]);
    expect(row).toEqual([
      { mediaId: "a", alt: "A" },
      { mediaId: "b", alt: "B", caption: "شرح" }
    ]);
    expect(replaceRow(body, 0, row.slice(1)).figures[0]).toEqual({ ...row[1], html: "after" });
    expect(replaceRow(body, 0, [...row, ...row, ...row])).toBe(body);
    expect(reuseFigureImage(body, 0, "video", 1).figures[0]).toEqual({
      ...body.figures[0],
      companions: [{ mediaId: "video", alt: "B", caption: "شرح" }]
    });
    expect(replaceRow(body, 0, [])).toEqual({ html: "opening\nafter", figures: [] });
  });
  it("shares just the picture, preserving the other language's text and image captions", () => {
    const figure = { mediaId: "other", html: "نص", alt: "وصف", caption: "تعليق" };
    const body = { html: "مقدمة", figures: [figure] };
    expect(reuseFigureImage(body, 0, "different")).toEqual({
      html: "مقدمة",
      figures: [{ ...figure, mediaId: "different" }]
    });
    expect(reuseFigureImage(body, 3, "new").figures).toEqual([figure, { mediaId: "new" }]);
    expect(body.figures).toEqual([figure]);
  });
  it("preserves both formatted fragments supplied by a visual selection", () => {
    const before = "<p><strong>قبل</strong></p>";
    const after = "<p><strong>بعد</strong></p>";
    const body = readArticleBody({ html: "<p><strong>قبلبعد</strong></p>" });
    expect(insertFigure(body, 0, [before, after], "m")).toEqual({
      html: before,
      figures: [{ mediaId: "m", html: after }]
    });
  });
  it("keeps existing article text and splits at a cursor within a paragraph", () => {
    const original = readArticleBody({ html: "<h2>Opening</h2><p>One Two</p>" });
    const body = insertFigure(original, 0, original.html.indexOf("Two"), "a");
    expect(original.figures).toEqual([]);
    expect(body).toEqual({
      html: "<h2>Opening</h2><p>One </p>",
      figures: [{ mediaId: "a", html: "<p>Two</p>" }]
    });
  });

  it("keeps links, lists, headings and their attributes intact", () => {
    for (const block of ['<a href="/path">click</a>', "<ul><li>step</li></ul>", "<h2>Title</h2>"]) {
      expect(splitArticleText(block + "<p>Then</p>", block.indexOf(">") + 2)).toEqual([
        block,
        "<p>Then</p>"
      ]);
    }
    expect(splitArticleText("A &amp; B", 5)).toEqual(["A &amp;", " B"]);
    expect(splitArticleText("😀عربي", 1)).toEqual(["😀", "عربي"]);
    expect(splitArticleText("Some input", 0)).toEqual(["", "Some input"]);
  });

  it("inserts before the next image and removes without losing the following Arabic text", () => {
    const body = readArticleBody({
      html: "أولاً\n",
      figures: [
        { mediaId: "1", html: "ثانياً\nثالثاً" },
        { mediaId: "2", html: "رابعاً" }
      ]
    });
    const next = insertFigure(body, 1, "ثانياً".length, "inserted");
    expect(next.figures.map((item) => item.mediaId)).toEqual(["1", "inserted", "2"]);
    expect(next.figures[1].html).toContain("ثالثاً");
    expect(removeFigure(next, 1)).toEqual(body);
    const merged = removeFigure(removeFigure(next, 1), 0);
    expect(merged.html.split(/\s+/)).toEqual(["أولاً", "ثانياً", "ثالثاً"]);
    expect(merged.figures).toEqual([body.figures[1]]);
  });

  it("moves only images and their captions, preserves text order on replacement", () => {
    const original = readArticleBody({
      figures: [
        { mediaId: "a", html: "Title", alt: "A", caption: "First" },
        { mediaId: "b", html: "End" }
      ]
    });
    const next = moveFigure(original, 0, 1);
    expect(next.figures).toEqual([
      { mediaId: "b", html: "Title" },
      { mediaId: "a", html: "End", alt: "A", caption: "First" }
    ]);
    expect(updateFigure(next, 1, { mediaId: "replacement" }).figures[1]).toEqual({
      mediaId: "replacement",
      html: "End",
      alt: "A",
      caption: "First"
    });
    expect(moveFigure(original, 0, -1)).toBe(original);
  });

  it("drops unexpected nested keys and enforces the document media budget", () => {
    const body = readArticleBody({
      figures: [
        null,
        false,
        { mediaId: 1 },
        { mediaId: "a", constructor: "invalid", url: "invalid", alt: [] }
      ]
    });
    expect(body.figures).toEqual([{ mediaId: "a" }]);
    const full = {
      ...body,
      figures: Array.from({ length: figureLimit }, () => ({ mediaId: "a" }))
    };
    expect(insertFigure(full, 0, 0, "extra")).toBe(full);
  });

  it("keeps independently authored words separate when removing an image", () => {
    const body = { html: "First", figures: [{ mediaId: "photo", html: "Second" }] };
    expect(removeFigure(body, 0)).toEqual({ html: "First\nSecond", figures: [] });
  });
});
