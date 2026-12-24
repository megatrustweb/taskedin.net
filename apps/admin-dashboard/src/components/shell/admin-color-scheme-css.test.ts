import { readFileSync, readdirSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { readAdminStyles } from "../../test/read-admin-styles";

const css = readAdminStyles();
const adminSourceRoot = fileURLToPath(new URL("../../", import.meta.url));
const rawColorPattern = /#[\da-f]{3,8}\b|rgba?\([^)]*\)/gi;

function listSourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name);
    return entry.isDirectory() ? listSourceFiles(path) : [path];
  });
}

function sourcePath(path: string) {
  return relative(adminSourceRoot, path).split(sep).join("/");
}

function sourceLine(source: string, index: number) {
  return source.slice(0, index).split("\n").length;
}

function stripCssComments(source: string) {
  return source.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));
}

function relativeLuminance(hex: string) {
  const channels = hex
    .slice(1)
    .match(/.{2}/g)!
    .map((channel) => Number.parseInt(channel, 16) / 255)
    .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return channels[0]! * 0.2126 + channels[1]! * 0.7152 + channels[2]! * 0.0722;
}

function contrastRatio(first: string, second: string) {
  const luminances = [relativeLuminance(first), relativeLuminance(second)].sort(
    (left, right) => right - left
  );
  return (luminances[0]! + 0.05) / (luminances[1]! + 0.05);
}

function cssColorViolations(path: string) {
  const source = stripCssComments(readFileSync(path, "utf8"));

  return [...source.matchAll(rawColorPattern)].flatMap((match) => {
    const index = match.index ?? 0;
    const declarationStart = Math.max(
      source.lastIndexOf(";", index),
      source.lastIndexOf("{", index)
    );
    const declaration = source.slice(declarationStart + 1, index);
    const property = declaration.match(/^\s*([\w-]+)\s*:/)?.[1];

    return property?.startsWith("--")
      ? []
      : [`${sourcePath(path)}:${sourceLine(source, index)} ${property ?? "unknown"}: ${match[0]}`];
  });
}

const presentationColorAllowlist = new Set([
  "components/shell/admin-theme.ts",
  "app/(protected)/settings/branding/page.tsx"
]);

function scriptColorViolations(path: string) {
  const relativePath = sourcePath(path);
  if (
    relativePath.includes(".test.") ||
    relativePath.includes(".spec.") ||
    presentationColorAllowlist.has(relativePath)
  ) {
    return [];
  }

  const source = readFileSync(path, "utf8");
  return [...source.matchAll(rawColorPattern)].map(
    (match) => `${relativePath}:${sourceLine(source, match.index ?? 0)} ${match[0]}`
  );
}

const corePalette = {
  light: {
    canvas: "#f7f5fa",
    surface: "#ffffff",
    raised: "#ffffff",
    soft: "#f7f5fa",
    hover: "#f3eff7",
    active: "#ede7f3",
    text: "#25212a",
    muted: "#6f6878",
    subtle: "#736c78",
    border: "#e6dfeb",
    "border-strong": "#d9d1df",
    "success-bg": "#eef8f2",
    "success-border": "#c3e4d1",
    "success-text": "#1c623e",
    "warning-bg": "#fff8e8",
    "warning-border": "#efd48e",
    "warning-text": "#694800",
    "danger-bg": "#fff2f0",
    "danger-border": "#f2c7c1",
    "danger-text": "#8d2018",
    "on-danger": "#ffffff",
    "info-bg": "#eef3fb",
    "info-border": "#d5e1f2",
    "info-text": "#365b88",
    "skeleton-base": "#ebe8ee",
    "skeleton-highlight": "#f7f6f8"
  },
  dark: {
    canvas: "#111015",
    surface: "#19171f",
    raised: "#211e28",
    soft: "#17151c",
    hover: "#28232f",
    active: "#352b43",
    text: "#f4f1f7",
    muted: "#b9b2c0",
    subtle: "#958e9d",
    border: "#393340",
    "border-strong": "#51485a",
    "success-bg": "#163126",
    "success-border": "#2d684c",
    "success-text": "#9de2ba",
    "warning-bg": "#392b12",
    "warning-border": "#755718",
    "warning-text": "#f2cf7d",
    "danger-bg": "#3a1c20",
    "danger-border": "#7d353e",
    "danger-text": "#ffb4bd",
    "on-danger": "#3a0710",
    "info-bg": "#172b3f",
    "info-border": "#315b80",
    "info-text": "#a9d1f5",
    "skeleton-base": "#2d2933",
    "skeleton-highlight": "#3a3442"
  }
} as const;

describe("admin color-scheme CSS contract", () => {
  it("declares the approved light and dark palette values", () => {
    for (const [mode, palette] of Object.entries(corePalette)) {
      for (const [role, value] of Object.entries(palette)) {
        expect(css).toContain(`--admin-${mode}-${role}: ${value};`);
      }
    }
  });

  it("maps explicit light and dark preferences to semantic tokens", () => {
    expect(css).toMatch(/:root\s*{[^}]*color-scheme:\s*light;/s);
    expect(css).toMatch(/html\[data-admin-color-scheme="light"\]\s*{[^}]*color-scheme:\s*light;/s);
    expect(css).toMatch(
      /html\[data-admin-color-scheme="dark"\]\s*{[^}]*color-scheme:\s*dark;[^}]*--admin-color-canvas:\s*var\(--admin-dark-canvas\);/s
    );
    expect(css).toContain(
      "--admin-color-surface: var(--admin-brand-background-light, var(--admin-light-surface));"
    );
    expect(css).toContain(
      "--admin-color-text: var(--admin-brand-text-light, var(--admin-light-text));"
    );
  });

  it("applies the dark semantic palette to system mode only when the OS prefers dark", () => {
    expect(css).toMatch(
      /@media\s*\(prefers-color-scheme:\s*dark\)\s*{[\s\S]*html\[data-admin-color-scheme="system"\]\s*{[^}]*color-scheme:\s*dark;[^}]*--admin-color-canvas:\s*var\(--admin-dark-canvas\);/s
    );
  });

  it("uses the contrast-safe primary accent for dark-mode text and focus", () => {
    expect(css).toMatch(
      /html\[data-admin-color-scheme="dark"\]\s*{[^}]*--admin-primary:\s*var\(--admin-dark-primary-strong\);[^}]*--primary:\s*var\(--admin-dark-primary-strong\);[^}]*--focus:\s*var\(--admin-dark-primary-strong\);/s
    );
    expect(css).toMatch(
      /@media\s*\(prefers-color-scheme:\s*dark\)\s*{[\s\S]*html\[data-admin-color-scheme="system"\]\s*{[^}]*--admin-primary:\s*var\(--admin-dark-primary-strong\);[^}]*--primary:\s*var\(--admin-dark-primary-strong\);[^}]*--focus:\s*var\(--admin-dark-primary-strong\);/s
    );
  });

  it("pairs destructive button fills with a mode-safe foreground", () => {
    expect(
      contrastRatio(corePalette.light["danger-text"], corePalette.light["on-danger"])
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(corePalette.dark["danger-text"], corePalette.dark["on-danger"])
    ).toBeGreaterThanOrEqual(4.5);
    expect(css).toContain("--admin-color-on-danger: var(--admin-light-on-danger);");
    expect(css).toMatch(
      /html\[data-admin-color-scheme="dark"\]\s*{[^}]*--admin-color-on-danger:\s*var\(--admin-dark-on-danger\);/s
    );
    expect(css).toMatch(
      /@media\s*\(prefers-color-scheme:\s*dark\)\s*{[\s\S]*html\[data-admin-color-scheme="system"\]\s*{[^}]*--admin-color-on-danger:\s*var\(--admin-dark-on-danger\);/s
    );
    expect(css).toMatch(
      /\.button\.danger\s*{[^}]*background:\s*var\(--danger\);[^}]*border-color:\s*var\(--danger\);[^}]*color:\s*var\(--admin-color-on-danger\);/s
    );
  });

  it("keeps the branding preview title and action independent of Admin surface colors", () => {
    const preview = stripCssComments(
      readFileSync(resolve(adminSourceRoot, "features/general/general.module.css"), "utf8")
    );
    expect(preview).not.toMatch(/\.sample\s+strong\s*{[^}]*\bcolor\s*:/);
    expect(preview).toMatch(
      /\.sample span:last-child\s*{[^}]*color:\s*var\(--admin-color-on-primary\);/
    );
  });

  it("does not reduce table text contrast while data refreshes", () => {
    const loadingTableRule = css.match(
      /\.admin-data-table-shell\.is-loading \.admin-data-table tbody\s*{([^}]*)}/s
    );

    expect(loadingTableRule?.[1]).toContain("pointer-events: none;");
    expect(loadingTableRule?.[1]).not.toMatch(/\bopacity\s*:/);
  });

  it("keeps compatibility aliases connected to mode-owned semantic tokens", () => {
    const aliases = {
      "--admin-background": "--admin-color-canvas",
      "--admin-text": "--admin-color-text",
      "--admin-surface": "--admin-color-surface",
      "--admin-surface-soft": "--admin-color-surface-soft",
      "--admin-border": "--admin-color-border",
      "--admin-hover": "--admin-color-hover",
      "--admin-active": "--admin-color-active"
    } as const;

    for (const [alias, semanticToken] of Object.entries(aliases)) {
      expect(css).toContain(`${alias}: var(${semanticToken});`);
    }
  });

  it("keeps presentation color literals inside approved custom-property boundaries", () => {
    const violations = listSourceFiles(adminSourceRoot).flatMap((path) => {
      if (path.endsWith(".css")) return cssColorViolations(path);
      if (/\.tsx?$/.test(path)) return scriptColorViolations(path);
      return [];
    });

    expect(violations, violations.join("\n")).toEqual([]);
  }, 15_000);
});
