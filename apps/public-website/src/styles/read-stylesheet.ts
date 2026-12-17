import { readFileSync } from "node:fs";
import { basename } from "node:path";

// Audits group each fragment with its original entry point, preserving color ownership.
const splitSheets = new Set(["home-figma.css", "home-widgets.css", "motion.css", "shell.css"]);
const localImport = /^@import "\.\/([a-z0-9-]+\.css)";$/gm;

export function stylesheetParts(url: URL): string[] {
  if (!splitSheets.has(basename(url.pathname))) return [];
  const source = readFileSync(url, "utf8");
  return Array.from(source.matchAll(localImport), (match) => match[1]!);
}

export function readStylesheet(url: URL) {
  const source = readFileSync(url, "utf8");
  if (!splitSheets.has(basename(url.pathname))) return source;
  return source.replace(localImport, (_, name: string) =>
    readFileSync(new URL(name, url), "utf8").trimEnd()
  );
}
