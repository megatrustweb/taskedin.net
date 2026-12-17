import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import type { SupportedLanguage } from "../lib/types";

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

// next/font controls the asset names. Use only the same files the browser
// will select for the Arabic font bootstrap. Preloading Latin files on
// English Home would compete with render-blocking stylesheets.
export function homeFontSources(css: string): string[] {
  const hints = new Set<string>();
  for (const [face] of css.matchAll(/@font-face\s*\{[^{}]*\}/gi)) {
    const family = /font-family:\s*["']?([^"';}]+)/i.exec(face)?.[1]?.trim();
    const range = /unicode-range:\s*([^;}]+)/i.exec(face)?.[1]?.toLowerCase();
    const url =
      /url\(["']?(\/_next\/static\/media\/[a-f0-9]{12,64}(?:-[a-z]+)?\.woff2)["']?\)/i.exec(
        face
      )?.[1];
    if (family !== "Noto Sans Arabic" || !range || !url || !/font-weight:\s*400\s*[;}]/i.test(face))
      continue;
    if (["ا", "1", "✓"].some((char) => covers(range, char))) hints.add(url);
  }
  return [...hints].slice(0, 3);
}

let compiled: Promise<string[]> | undefined;
async function compiledFontHints() {
  // Only inspect local production artifacts, once per server process. The
  // normal next/font rules remain sufficient on dev and other bundlers.
  const dir = join(process.cwd(), ".next", "static", "css");
  const names = (await readdir(dir))
    .filter((name) => /^[a-f0-9]{12,64}\.css$/.test(name))
    .sort()
    .slice(0, 32);
  const faces = await Promise.all(
    names.map(async (name) => homeFontSources(await readFile(join(dir, name), "utf8")))
  );
  return [...new Set(faces.flat())].slice(0, 3);
}

export async function homeFontHints(language: SupportedLanguage, path: string | null) {
  if (
    process.env.NODE_ENV !== "production" ||
    language !== "ar" ||
    (path !== "/" && path !== "/ar")
  )
    return [];
  compiled ??= compiledFontHints().catch(() => []);
  return compiled;
}
