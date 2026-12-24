import { afterEach, describe, expect, it, vi } from "vitest";
import type { PublicPageResponse } from "../lib/types";
import { homeFontHints, indexFontSources, pageFontHints } from "./home-font-hints.server";

vi.mock("node:fs/promises", () => ({
  readdir: async () => [{ name: "abc123def456.css", isFile: () => true }],
  readFile: async () => face("Noto Sans Arabic", "U+06??", 1) + face("Inter", "U+00??", 2, 700)
}));

const homeFontSources = (css: string) => indexFontSources(css).arabic;

const source = (id: number) => `/_next/static/media/abc123def456${id}-s.woff2`;
const face = (family: string, range: string, id: number, weight = 400) =>
  `@font-face {font-family: "${family}"; font-weight: ${weight}; src:url(${source(id)}) format("woff2");unicode-range:${range}}`;

describe("Home font hints", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("preloads Arabic for the three inner purposes without duplicating Home or device fonts", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const hints = (purpose: PublicPageResponse["page"]["purpose"], role = "systemArabic") =>
      pageFontHints({
        language: "ar",
        page: { purpose },
        theme: { fontRoles: { ar: { body: role, display: role } } }
      } as PublicPageResponse);
    const home = await homeFontHints("ar", "/");
    expect(home).toEqual([{ href: source(1), fetchPriority: "high" }]);
    for (const purpose of ["PRICING", "FEATURE_DETAIL", "BLOG_POST"] as const) {
      expect(await hints(purpose)).toEqual(
        purpose === "PRICING" ? home : [{ href: source(1), fetchPriority: "low" }]
      );
      expect(await hints(purpose, "deviceArabic")).toEqual([]);
    }
    expect(await hints("HOME")).toEqual([]);
    expect(await homeFontHints("ar", "/")).toEqual(home);
    expect(await hints("STANDARD")).toEqual([]);
    vi.stubEnv("NODE_ENV", "development");
    expect(await hints("PRICING")).toEqual([]);
  });

  it("discovers the enabled loader, managed heading and body together", () => {
    const display = "Montserrat Alternates";
    const fonts = indexFontSources(
      [
        face(display, "U+00??", 1, 400),
        face(display, "U+00??", 2, 600),
        face(display, "U+00??", 3, 700),
        face(display, "U+06??", 4, 700),
        face("Inter", "U+00??", 5, 400),
        face("Inter", "U+00??", 5, 700),
        face("Inter", "U+00??", 6, 700).replace(source(6), "https://example.com/font.woff2")
      ].join("")
    );
    const first = (id: number) => ({ href: source(id), fetchPriority: "auto" });
    expect(fonts.english({ body: "inter", display: "inter" }, false)).toEqual([first(5)]);
    expect(fonts.english({ body: "inter", display: "montserratAlternates" }, true)).toEqual([
      first(2),
      first(3),
      first(5)
    ]);
    expect(
      fonts.english({ body: "montserratAlternates", display: "montserratAlternates" }, false)
    ).toEqual([first(3), first(1)]);
    expect(
      fonts.english({ body: "inter", display: "montserratAlternates" }, true, "heading")
    ).toEqual([first(3)]);
    expect(fonts.arabic).toEqual([]);
  });

  it("only hints the local Arabic bootstrap subsets, once per file", () => {
    const arabic = "Noto Sans Arabic";
    const heading = "Montserrat Alternates";
    const css = [
      face(arabic, "U+0000-00FF", 2),
      face(arabic, "U+0259, U+25a0-27bf", 3),
      face(arabic, "U+0600-06FF", 4, 700),
      face(heading, "U+0000-00FF", 5, 600),
      face(heading, "U+0000-00FF", 6),
      face("Inter", "U+00??", 7),
      face("Inter", "U+0400-04FF", 8),
      face("Unused", "U+06??", 9),
      face(arabic, "U+0600-06FF", 1),
      face(arabic, "u+06??", 1)
    ].join("");
    expect(homeFontSources(css)).toEqual([
      { href: source(1), fetchPriority: "high" },
      { href: source(2), fetchPriority: "low" },
      { href: source(3), fetchPriority: "low" }
    ]);
    expect(homeFontSources(face(arabic, "U+06??", 1))).toEqual([
      { href: source(1), fetchPriority: "high" }
    ]);
  });

  it("prioritizes a shared Arabic subset even if the digits appear first", () => {
    const arabic = "Noto Sans Arabic";
    const digits = face(arabic, "U+0000-00FF", 2);
    expect(homeFontSources(digits)).toEqual([{ href: source(2), fetchPriority: "low" }]);
    expect(homeFontSources(digits + face(arabic, "U+06??", 2))).toEqual([
      { href: source(2), fetchPriority: "high" }
    ]);
  });

  it("ignores missing ranges, unrelated styles and paths outside hashed Next font assets", () => {
    const css = face("Noto Sans Arabic", "U+06??", 1);
    const badPaths = [
      "https://example.org" + source(1),
      source(1) + "?v=1",
      "/_next/static/media/../abc123def456-s.woff2",
      "/uploads/abc123def456-s.woff2"
    ];
    expect(
      homeFontSources(
        badPaths.map((path) => css.replace(source(1), path)).join("") +
          css.replace("unicode-range:U+06??", "")
      )
    ).toEqual([]);
  });

  it("resolves Turbopack's relative subset URLs to local hashed media only", () => {
    const file = "3fd1b3eda9c5392f-s.28efgb-r-zxeb.woff2";
    const css = face("Noto Sans Arabic", "U+6??", 1)
      .replace('"Noto Sans Arabic"', "Noto Sans Arabic")
      .replace(source(1), "../media/" + file);
    expect(homeFontSources(css + css)).toEqual([
      { href: "/_next/static/media/" + file, fetchPriority: "high" }
    ]);
    for (const invalid of [
      "../../media/" + file,
      "../media/../" + file,
      "../media/" + file + "?v=1",
      "https://example.org/../media/" + file,
      "../media/abc123def456-s.woff2",
      "../media/3fd1b3eda9c5392f-s.invalid.woff2"
    ]) {
      expect(homeFontSources(css.replace("../media/" + file, invalid))).toEqual([]);
    }
  });

  it("does not scan assets for development, unknown routes or inner pages", async () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(await homeFontHints("ar", "/ar")).toEqual([]);
    vi.stubEnv("NODE_ENV", "production");
    expect(await homeFontHints("en", "/en")).toEqual([]);
    expect(await homeFontHints("ar", "/pricing")).toEqual([]);
    expect(await homeFontHints("ar", null)).toEqual([]);
    expect(await homeFontHints("en", "/en/pricing")).toEqual([]);
    expect(await homeFontHints("ar", "/en")).toEqual([]);
  });
});
