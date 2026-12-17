import { describe, expect, it } from "vitest";
import {
  figureLimit,
  insertFigure,
  moveFigure,
  readArticleBody,
  removeFigure,
  splitArticleText,
  updateFigure
} from "./article-body";

describe("article images and following text", () => {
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

  it("drops unexpected nested keys and refuses a 21st image", () => {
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
