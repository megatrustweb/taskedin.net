import { readFileSync } from "node:fs";
import postcss, { type AtRule, type Declaration, type Root, type Rule } from "postcss";
import { describe, expect, it } from "vitest";

const colorSchemeStyles = postcss.parse(
  readFileSync(new URL("../styles/color-scheme.css", import.meta.url), "utf8")
);
const baseStyles = postcss.parse(
  readFileSync(new URL("../styles/base.css", import.meta.url), "utf8")
);
const layoutStyles = postcss.parse(
  readFileSync(new URL("../styles/layout.css", import.meta.url), "utf8")
);

const requiredSemanticVariables = [
  "--color-canvas",
  "--color-section",
  "--color-surface",
  "--color-surface-soft",
  "--color-surface-elevated",
  "--color-surface-inset",
  "--color-text-primary",
  "--color-text-muted",
  "--color-text-subtle",
  "--color-text-disabled",
  "--color-on-brand",
  "--color-line",
  "--color-line-strong",
  "--color-focus-ring",
  "--color-overlay",
  "--color-scrim",
  "--color-primary",
  "--color-primary-strong",
  "--color-secondary",
  "--gradient-brand",
  "--gradient-surface",
  "--color-success",
  "--color-success-surface",
  "--color-success-border",
  "--color-warning",
  "--color-warning-surface",
  "--color-warning-border",
  "--color-danger",
  "--color-danger-surface",
  "--color-danger-border",
  "--color-info",
  "--color-info-surface",
  "--color-info-border",
  "--shadow-card",
  "--shadow-floating"
] as const;

function selectorDeclarations(root: Root | AtRule, selector: string) {
  let match: Rule | undefined;
  root.walkRules((rule) => {
    if (
      !match &&
      rule.selector
        .split(",")
        .map((part) => part.trim())
        .includes(selector)
    ) {
      match = rule;
    }
  });
  if (!match) throw new Error(`Missing CSS contract selector: ${selector}`);
  return Object.fromEntries(
    match.nodes
      .filter((node): node is Declaration => node.type === "decl")
      .map((declaration) => [declaration.prop, declaration.value])
  );
}

function mediaRule(query: string) {
  const match = colorSchemeStyles.nodes.find(
    (node): node is AtRule =>
      node.type === "atrule" && node.name === "media" && node.params === query
  );
  if (!match) throw new Error(`Missing CSS contract media query: ${query}`);
  return match;
}

function expectCompleteSemantics(declarations: Record<string, string>) {
  for (const variable of requiredSemanticVariables) {
    expect(declarations, `Missing ${variable}`).toHaveProperty(variable);
  }
  expect(declarations).toMatchObject({
    "--line": "var(--color-line)",
    "--muted": "var(--color-text-muted)",
    "--surface": "var(--color-surface)"
  });
}

describe("public adaptive semantic theme contract", () => {
  it("scopes the active locale font to the page shell without a stale html descendant override", () => {
    expect(selectorDeclarations(layoutStyles, ".site-shell")["font-family"]).toBe(
      "var(--font-body)"
    );
    expect(baseStyles.toString()).not.toContain('html[lang="ar"] body *');
  });

  it("applies the approved Arabic family to every active Arabic shell descendant", () => {
    let descendants: Record<string, string> | undefined;
    baseStyles.walkRules((rule) => {
      if (
        rule.selector
          .split(",")
          .map((part) => part.trim())
          .includes('.site-shell[lang="ar"] *')
      ) {
        descendants = Object.fromEntries(
          rule.nodes
            .filter((node): node is Declaration => node.type === "decl")
            .map((declaration) => [declaration.prop, declaration.value])
        );
      }
    });

    expect(descendants?.["font-family"]).toBe("var(--font-arabic), Tahoma, Arial, sans-serif");
  });

  it("defaults missing and System preferences to the complete light semantic palette", () => {
    const root = selectorDeclarations(colorSchemeStyles, ":root");
    const system = selectorDeclarations(
      colorSchemeStyles,
      'html[data-public-color-scheme="system"]'
    );

    expect(root["color-scheme"]).toBe("light");
    expect(system["color-scheme"]).toBe("light");
    expect(root["--color-primary"]).toContain("--public-theme-light-primary");
    expectCompleteSemantics(root);
    expectCompleteSemantics(system);
  });

  it("maps explicit Light and Dark preferences to their source variables", () => {
    const light = selectorDeclarations(colorSchemeStyles, 'html[data-public-color-scheme="light"]');
    const dark = selectorDeclarations(colorSchemeStyles, 'html[data-public-color-scheme="dark"]');

    expect(light["color-scheme"]).toBe("light");
    expect(light["--color-canvas"]).toContain("--public-theme-light-surface-default");
    expect(dark["color-scheme"]).toBe("dark");
    expect(dark["--color-canvas"]).toContain("--public-theme-dark-canvas");
    expect(dark["--color-on-brand"]).toBe("var(--public-theme-dark-on-brand, #17121c)");
    expectCompleteSemantics(light);
    expectCompleteSemantics(dark);
  });

  it("maps System to the complete dark palette only inside the OS dark query", () => {
    const systemDark = selectorDeclarations(
      mediaRule("(prefers-color-scheme: dark)"),
      'html[data-public-color-scheme="system"]'
    );

    expect(systemDark["color-scheme"]).toBe("dark");
    expect(systemDark["--color-surface"]).toContain("--public-theme-dark-surface");
    expectCompleteSemantics(systemDark);
  });

  it("uses active canvas semantics for root, shell, loading, error, and fallback surfaces", () => {
    expect(selectorDeclarations(baseStyles, "html")["background"]).toBe("var(--color-canvas)");
    expect(selectorDeclarations(baseStyles, "body")["background"]).toBe("var(--color-canvas)");
    expect(selectorDeclarations(baseStyles, ".local-api-fallback")["background"]).toBe(
      "var(--color-canvas)"
    );
    expect(selectorDeclarations(baseStyles, ".loading-page")["background"]).toBe(
      "var(--color-canvas)"
    );
    expect(selectorDeclarations(layoutStyles, ".site-shell")["background"]).toBe(
      "var(--color-canvas)"
    );
    expect(selectorDeclarations(layoutStyles, ".site-shell")).not.toHaveProperty("--color-primary");
  });
});
