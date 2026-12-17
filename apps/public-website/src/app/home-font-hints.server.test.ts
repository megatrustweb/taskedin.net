import { afterEach, describe, expect, it, vi } from "vitest";
import { homeFontHints, homeFontSources } from "./home-font-hints.server";

const source = (id: number) => `/_next/static/media/abc123def456${id}-s.woff2`;
const face = (family: string, range: string, id: number, weight = 400) =>
  `@font-face {font-family: "${family}"; font-weight: ${weight}; src:url(${source(id)}) format("woff2");unicode-range:${range}}`;

describe("Home font hints", () => {
  afterEach(() => vi.unstubAllEnvs());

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
    expect(homeFontSources(css)).toEqual([source(2), source(3), source(1)]);
    expect(homeFontSources(face(arabic, "U+06??", 1))).toEqual([source(1)]);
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
