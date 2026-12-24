import { readStylesheet, stylesheetParts } from "./read-stylesheet";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";
import { describe, expect, it } from "vitest";

import {
  AUDITED_PUBLIC_COLOR_FILES,
  PUBLIC_COLOR_AUDIT_ALLOWLIST
} from "./public-color-audit-allowlist";

const directColorPattern = /#[\da-f]{3,8}\b|rgba?\([^)]*\)|(?<![-\w])(?:white|black)(?![-\w])/gi;

type DirectColor = {
  classification?: CustomColorClassification;
  file: string;
  property: string;
  selector: string;
  value: string;
};

type CustomColorClassification = Readonly<{
  kind: "adaptive" | "decorative" | "protected" | "semantic-source";
  reason: string;
}>;

const fixedCustomColorClassifications = new Map<string, CustomColorClassification>([
  [
    "home-figma.css|--carousel-card-glow-color",
    { kind: "decorative", reason: "Feature carousel glow keeps its authored accent tone." }
  ],
  [
    "home-figma.css|--features-wheel-v2-dark-background",
    { kind: "protected", reason: "The fixed-dark feature-wheel artwork owns this backdrop." }
  ],
  [
    "home-figma.css|--features-wheel-v2-dark-muted",
    { kind: "protected", reason: "The fixed-dark feature-wheel artwork owns this text tone." }
  ],
  [
    "home-figma.css|--features-wheel-v2-dark-text",
    { kind: "protected", reason: "The fixed-dark feature-wheel artwork owns this text tone." }
  ],
  [
    "logo-marquee.css|--home-logo-mark",
    { kind: "protected", reason: "Logo-card marks retain their authored brand colors." }
  ]
]);

function classifyCustomColor(
  file: string,
  property: string,
  propertyValues: readonly string[]
): CustomColorClassification | undefined {
  if (file === "color-scheme.css" && /^(?:--color-|--gradient-|--shadow-)/.test(property)) {
    return {
      kind: "semantic-source",
      reason: "The centralized adaptive palette owns this Light/Dark/System source value."
    };
  }
  if (propertyValues.some((value) => /var\(--(?:color|public-theme-dark)-/.test(value))) {
    return {
      kind: "adaptive",
      reason: "This authored variable has an explicit semantic dark-mode mapping."
    };
  }
  if (/^--(?:about|home)-(?:art|brand)-/.test(property)) {
    return {
      kind: "decorative",
      reason: "This generated illustration/brand variable is not a page surface or content role."
    };
  }
  return fixedCustomColorClassifications.get(`${file}|${property}`);
}

function directColorsFromSource(file: string, source: string): DirectColor[] {
  const root = postcss.parse(source);
  const results: DirectColor[] = [];
  const customPropertyValues = new Map<string, string[]>();

  root.walkDecls((declaration) => {
    if (!declaration.prop.startsWith("--")) return;
    const values = customPropertyValues.get(declaration.prop) ?? [];
    values.push(declaration.value);
    customPropertyValues.set(declaration.prop, values);
  });

  root.walkDecls((declaration) => {
    const selector = declaration.parent?.type === "rule" ? declaration.parent.selector : "@root";
    for (const match of declaration.value.matchAll(directColorPattern)) {
      results.push({
        classification: declaration.prop.startsWith("--")
          ? classifyCustomColor(
              basename(file),
              declaration.prop,
              customPropertyValues.get(declaration.prop) ?? []
            )
          : undefined,
        file: basename(file),
        property: declaration.prop,
        selector,
        value: match[0].toLowerCase()
      });
    }
  });
  return results;
}

function directColors(file: string): DirectColor[] {
  return directColorsFromSource(file, readStylesheet(new URL(file, import.meta.url)));
}

function key(entry: DirectColor) {
  const selector = entry.selector.replace(/\r\n?/g, "\n").replace(/\s+/g, " ").trim();
  return `${entry.file}|${selector}|${entry.property}|${entry.value}`;
}

function customColorInventory(entries: readonly DirectColor[]) {
  const byFile = new Map<string, DirectColor[]>();
  for (const entry of entries) {
    if (!entry.property.startsWith("--") || !entry.classification) continue;
    const fileEntries = byFile.get(entry.file) ?? [];
    fileEntries.push(entry);
    byFile.set(entry.file, fileEntries);
  }
  return Object.fromEntries(
    [...byFile.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([file, fileEntries]) => {
        const classifications = Object.fromEntries(
          ["adaptive", "decorative", "protected", "semantic-source"].map((kind) => [
            kind,
            fileEntries.filter((entry) => entry.classification?.kind === kind).length
          ])
        );
        const rows = fileEntries
          .map((entry) => `${key(entry)}|${entry.classification!.kind}`)
          .sort();
        return [
          file,
          {
            classifications,
            count: rows.length,
            digest: createHash("sha256").update(rows.join("\n")).digest("hex")
          }
        ];
      })
  );
}

const REVIEWED_CUSTOM_COLOR_INVENTORY = {
  "about-timeline-effects.css": {
    classifications: { adaptive: 0, decorative: 36, protected: 0, "semantic-source": 0 },
    count: 36,
    digest: "c08a8ef5c84010956a0350d29356bfcc4c6a79fabd070ac3dd262b3355eb303a"
  },
  "about-timeline.css": {
    classifications: { adaptive: 0, decorative: 19, protected: 0, "semantic-source": 0 },
    count: 19,
    digest: "ddc94e4b973d1920451b55890671bd5f18d993f24692845f1f37b35f8ffb7526"
  },
  "color-scheme.css": {
    classifications: { adaptive: 0, decorative: 0, protected: 0, "semantic-source": 86 },
    count: 86,
    digest: "9e02fc099b2795429315c404e2e254b95d6bf18efdda8e13df813dbf6a4e62e3"
  },
  "home-figma.css": {
    classifications: { adaptive: 191, decorative: 113, protected: 5, "semantic-source": 0 },
    count: 309,
    digest: "4fe94cd00d634526b06006ab9c23eae3a4342f0116ee63b63db3936229466348"
  },
  "logo-marquee.css": {
    classifications: { adaptive: 0, decorative: 0, protected: 10, "semantic-source": 0 },
    count: 10,
    digest: "a0efd7115d048ecea9e1b86e9d5c8d3caed1b9801d353fa651db24c3afead73b"
  }
};

function discoverStylesheets(directory: string, relativeTo: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolutePath = resolve(directory, entry.name);
    if (entry.isDirectory()) return discoverStylesheets(absolutePath, relativeTo);
    if (!entry.isFile() || !entry.name.endsWith(".css")) return [];
    return [relative(relativeTo, absolutePath).replaceAll("\\", "/")];
  });
}

describe("public direct-color audit", () => {
  it("audits every public stylesheet and CSS module", () => {
    const stylesDirectory = dirname(fileURLToPath(import.meta.url));
    const sourceDirectory = resolve(stylesDirectory, "..");
    const discovered = discoverStylesheets(sourceDirectory, stylesDirectory).sort();
    const audited = AUDITED_PUBLIC_COLOR_FILES.flatMap((file) => [
      file.replace(/^\.\//, ""),
      ...stylesheetParts(new URL(file, import.meta.url))
    ]).sort();

    expect(audited).toEqual(discovered);
  });

  it("keeps status and Admin preview selection layers on semantic public roles", () => {
    const statusCss = readFileSync(new URL("./status-message.css", import.meta.url), "utf8");
    const previewCss = readFileSync(
      new URL("../app/admin-preview/preview.css", import.meta.url),
      "utf8"
    );

    expect(statusCss).toContain("background: var(--color-surface)");
    expect(statusCss).toContain("background: var(--color-primary-strong)");
    expect(previewCss).toMatch(/\.admin-live-preview[\s\S]*var\(--color-surface-default\)/);
    expect(previewCss).toMatch(
      /\.admin-preview-widget-boundary\.is-selected[\s\S]*var\(--color-primary\)/
    );
    expect(previewCss).toMatch(
      /\.admin-preview-widget-boundary__hidden-layer[\s\S]*var\(--color-text-primary\)/
    );
    expect(previewCss).toContain("outline: 3px solid var(--color-focus-ring)");
  });

  it("classifies every direct color in the core adaptive-theme styles", () => {
    const discovered = AUDITED_PUBLIC_COLOR_FILES.flatMap(directColors);
    const allowed = new Set(PUBLIC_COLOR_AUDIT_ALLOWLIST.map(key));
    const violations = discovered.filter((entry) =>
      entry.property.startsWith("--") ? !entry.classification : !allowed.has(key(entry))
    );

    expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
  });

  it("fails closed for an unclassified color-bearing custom property", () => {
    const [entry] = directColorsFromSource(
      "synthetic.css",
      ".card { --card-surface: #fff; background: var(--card-surface); }"
    );

    expect(entry).toMatchObject({
      classification: undefined,
      file: "synthetic.css",
      property: "--card-surface",
      value: "#fff"
    });
  });

  it("records a reasoned category for every color-bearing custom property", () => {
    const customColors = AUDITED_PUBLIC_COLOR_FILES.flatMap(directColors).filter((entry) =>
      entry.property.startsWith("--")
    );

    expect(new Set(customColors.map((entry) => entry.classification?.kind))).toEqual(
      new Set(["adaptive", "decorative", "protected", "semantic-source"])
    );
    for (const entry of customColors) {
      expect(entry.classification?.reason.trim().length, key(entry)).toBeGreaterThan(0);
    }
  });

  it("matches the exact reviewed custom-property color inventory", () => {
    const customColors = AUDITED_PUBLIC_COLOR_FILES.flatMap(directColors);

    expect(customColorInventory(customColors)).toEqual(REVIEWED_CUSTOM_COLOR_INVENTORY);
  });

  it("rejects decorative-prefix additions and light-only adaptive overrides", () => {
    const homeFile = "./home-figma.css";
    const source = readStylesheet(new URL(homeFile, import.meta.url));
    const expected = customColorInventory(directColors(homeFile));
    const decorativeBypass = customColorInventory(
      directColorsFromSource(homeFile, `${source}\n.new-card { --home-art-surface: #fff; }`)
    );
    const adaptiveBypass = customColorInventory(
      directColorsFromSource(homeFile, `${source}\n.light-card { --home-ui-fill-10erex: #fff; }`)
    );

    expect(decorativeBypass).not.toEqual(expected);
    expect(adaptiveBypass).not.toEqual(expected);
  });

  it("keeps allowlist entries scoped, reasoned, and backed by a real occurrence", () => {
    const auditedNames = new Set(AUDITED_PUBLIC_COLOR_FILES.map((file) => basename(file)));
    const discovered = new Set(AUDITED_PUBLIC_COLOR_FILES.flatMap(directColors).map(key));

    for (const entry of PUBLIC_COLOR_AUDIT_ALLOWLIST) {
      expect(auditedNames.has(entry.file), `${entry.file} is not audited`).toBe(true);
      expect(entry.reason.trim().length, `${key(entry)} has no reason`).toBeGreaterThan(0);
      expect(discovered.has(key(entry)), `${key(entry)} is stale`).toBe(true);
    }
  });
});
