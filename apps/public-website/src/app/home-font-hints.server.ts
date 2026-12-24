import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import type { PublicPageResponse, SupportedLanguage } from "../lib/types";

function covers(range: string, character: string) {
  const point = character.charCodeAt(0);
  return range.split(",").some((item) => {
    const match = /^u\+([a-f\d?]{1,6})(?:-([a-f\d]{1,6}))?$/.exec(item.trim());
    if (!match) return false;
    const start = match[1]!;
    return (
      parseInt(start.replaceAll("?", "0"), 16) <= point &&
      parseInt(match[2] ?? start.replaceAll("?", "f"), 16) >= point
    );
  });
}

// Webpack emits absolute paths. Turbopack adds a second hash and refers to
// the sibling media directory. Only a validated filename reaches the URL.
function fontUrl(face: string) {
  const src = /url\(["']?([^"'()]+)["']?\)/i.exec(face)?.[1];
  if (!src) return;
  if (/^\/_next\/static\/media\/[a-f0-9]{12,64}(?:-[a-z]+)?\.woff2$/i.test(src)) return src;
  const file = /^\.\.\/media\/([a-f0-9]{16}-s\.[a-z0-9_-]{13}\.woff2)$/i.exec(src)?.[1];
  if (file) return "/_next/static/media/" + file;
}

export type FontHint = { href: string; fetchPriority: "auto" | "high" | "low" };

type EnglishRoles = PublicPageResponse["theme"]["fontRoles"]["en"];

export function indexFontSources(css: string) {
  const arabic = new Map<string, FontHint>();
  const latin = new Map<string, string>();
  for (const [face] of css.matchAll(/@font-face\s*\{[^{}]*\}/gi)) {
    const family = /font-family:\s*["']?([^"';}]+)/i.exec(face)?.[1]?.trim();
    const range = /unicode-range:\s*([^;}]+)/i.exec(face)?.[1]?.toLowerCase();
    const weight = /font-weight:\s*(\d+)\s*[;}]/i.exec(face)?.[1];
    const href = fontUrl(face);
    if (!range || !weight || !href) continue;

    if (family === "Noto Sans Arabic" && weight === "400") {
      // A combined face only needs one preload, prioritizing Arabic over digits.
      if (covers(range, "ا")) arabic.set(href, { href, fetchPriority: "high" });
      else if (!arabic.has(href) && (covers(range, "1") || covers(range, "✓"))) {
        arabic.set(href, { href, fetchPriority: "low" });
      }
    } else if ((family === "Montserrat Alternates" || family === "Inter") && covers(range, "A")) {
      const role = family === "Inter" ? "inter" : "montserratAlternates";
      latin.set(role + weight, href);
    }
  }
  return {
    arabic: [...arabic.values()]
      .sort((a, b) => Number(a.fetchPriority === "low") - Number(b.fetchPriority === "low"))
      .slice(0, 3),
    english(roles: EnglishRoles, loader: boolean, scope: "home" | "heading" = "home") {
      // Inner pages have a shorter first screen. Let CSS discover secondary
      // text there so it doesn't compete with the leading heading or picture.
      const files = new Set<string>();
      const keys = [roles.display + "700"];
      if (scope === "home") {
        keys.push(roles.body + "400");
        if (loader) keys.unshift("montserratAlternates600");
      }
      for (const key of keys) {
        const href = latin.get(key);
        if (href) files.add(href);
      }
      return Array.from(files, (href): FontHint => ({ href, fetchPriority: "auto" }));
    }
  };
}

let compiled: Promise<ReturnType<typeof indexFontSources>> | undefined;
async function compiledFontHints() {
  // Inspect the current production build once, independently of the request path.
  for (const [folder, pattern] of [
    ["css", /^[a-f0-9]{12,64}\.css$/],
    ["chunks", /^[a-z0-9_-]{13}\.css$/]
  ] as const) {
    const dir = join(process.cwd(), ".next", "static", folder);
    const files = await readdir(dir, { withFileTypes: true }).catch(() => []);
    const names = files
      .filter((file) => file.isFile() && pattern.test(file.name))
      .map((file) => file.name)
      .sort()
      .slice(0, 32);
    if (!names.length) continue;
    const styles = await Promise.all(names.map((name) => readFile(join(dir, name), "utf8")));
    return indexFontSources(styles.join("\n"));
  }
  return indexFontSources("");
}

function compiledStyles() {
  return (compiled ??= compiledFontHints().catch(() => indexFontSources("")));
}

const innerFirstScreens = new Set(["PRICING", "FEATURE_DETAIL", "BLOG_POST"]);

export async function pageFontHints({ language, page, theme, siteSettings }: PublicPageResponse) {
  if (process.env.NODE_ENV !== "production") return [];
  // The layout already handles Arabic Home. Choose inner pages by their
  // resolved purpose, so aliases and localized slugs use the same assets.
  if (page.purpose !== "HOME" && !innerFirstScreens.has(page.purpose)) return [];
  if (language === "ar") {
    const { body, display } = theme.fontRoles.ar;
    if (page.purpose === "HOME" || (body === "deviceArabic" && display === "deviceArabic"))
      return [];
    const { arabic } = await compiledStyles();
    // On image-led pages let the cover and logo get a connection first.
    // CSS can promote the text request as soon as the font is needed.
    if (page.purpose === "PRICING") return arabic;
    const text = arabic.find((hint) => hint.fetchPriority === "high");
    return text ? [{ href: text.href, fetchPriority: "low" as const }] : [];
  }
  const fonts = await compiledStyles();
  return fonts.english(
    theme.fontRoles.en,
    siteSettings?.publicPageLoaderEnabled ?? true,
    page.purpose === "HOME" ? "home" : "heading"
  );
}

export async function homeFontHints(language: SupportedLanguage, path: string | null) {
  if (
    process.env.NODE_ENV !== "production" ||
    language !== "ar" ||
    (path !== "/" && path !== "/ar")
  )
    return [];
  return (await compiledStyles()).arabic;
}
