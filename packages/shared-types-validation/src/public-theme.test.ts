import { describe, expect, it } from "vitest";

type ParseResult = { success: boolean; data?: unknown; error?: unknown };
type ThemeSchema = {
  parse(input: unknown): Record<string, unknown>;
  safeParse(input: unknown): ParseResult;
};
type ThemeResolution = {
  data: Record<string, unknown>;
  issues: Array<{ path: PropertyKey[]; message: string }>;
};

const publicContracts = (await import("./index.ts")) as unknown as {
  publicThemeConfigSchema?: ThemeSchema;
  defaultPublicTheme?: Record<string, unknown>;
  publicFontRoleFamilies?: Record<string, { family: string; fallback: readonly string[] }>;
  resolvePublicTheme?: (input: unknown) => ThemeResolution;
};

function requiredExport<T>(value: T | undefined, name: string): T {
  expect(value, `${name} must be exported`).toBeDefined();
  return value as T;
}

describe("publicThemeConfigSchema", () => {
  it("normalizes an empty value to the approved light theme and Material 3 breakpoints", () => {
    const schema = requiredExport(
      publicContracts.publicThemeConfigSchema,
      "publicThemeConfigSchema"
    );

    const parsed = schema.parse({});

    expect(parsed.version).toBe(1);
    expect(parsed.mode).toBe("light");
    expect(parsed.semanticColors).toEqual({
      primary: "#71509c",
      secondary: "#6ebbb9",
      textPrimary: "#25212a",
      textMuted: "#6f6878",
      surface: "#ffffff",
      surfaceDefault: "#f8fafc",
      surfaceSoft: "#f7f5fa"
    });
    expect(parsed.responsiveProfile).toEqual({
      breakpoints: {
        medium: 600,
        expanded: 840,
        large: 1200,
        extraLarge: 1600
      }
    });
    expect(parsed.fontRoles).toEqual({
      en: { body: "inter", display: "montserratAlternates" },
      ar: { body: "systemArabic", display: "systemArabic" }
    });
    expect(parsed.containers).toMatchObject({ contentMaxWidth: 1440 });
  });

  it("maps safe font-role tokens to the committed design families and fallbacks", () => {
    const families = requiredExport(
      publicContracts.publicFontRoleFamilies,
      "publicFontRoleFamilies"
    );

    expect(families).toEqual({
      montserratAlternates: {
        family: "Montserrat Alternates",
        fallback: ["Montserrat", "Arial", "sans-serif"]
      },
      inter: { family: "Inter", fallback: ["Arial", "sans-serif"] },
      systemArabic: {
        family: "system-ui",
        fallback: ["Tahoma", "Arial", "sans-serif"]
      },
      deviceArabic: {
        family: "Tahoma",
        fallback: ["system-ui", "Arial", "sans-serif"]
      }
    });
  });

  it("rejects raw CSS, font URLs, and unknown motion or background presets", () => {
    const schema = requiredExport(
      publicContracts.publicThemeConfigSchema,
      "publicThemeConfigSchema"
    );

    expect(schema.safeParse({ rawCss: ":root { --brand: red; }" }).success).toBe(false);
    expect(schema.safeParse({ colorPresets: ["#112233", "#112233"] }).success).toBe(false);
    expect(schema.safeParse({ colorPresets: ["red"] }).success).toBe(false);
    expect(schema.safeParse({ colorPresets: ["#112233", "#ababab"] }).success).toBe(true);
    expect(
      schema.safeParse({
        colorPresets: Array.from({ length: 25 }, (_, i) => "#" + String(i).padStart(6, "0"))
      }).success
    ).toBe(false);
    expect(
      schema.safeParse({
        fontRoles: {
          en: { body: "https://fonts.example/font.css", display: "montserratAlternates" },
          ar: { body: "systemArabic", display: "systemArabic" }
        }
      }).success
    ).toBe(false);
    expect(schema.safeParse({ motion: { profile: "cinematic" } }).success).toBe(false);
    expect(
      schema.safeParse({ backgroundPresets: { page: "video", section: "soft" } }).success
    ).toBe(false);
    expect(
      schema.safeParse({ backgroundPresets: { page: "none", section: "brand" } }).success
    ).toBe(true);
  });

  it.each([
    { input: { spacing: { xs: -1 } }, label: "negative spacing" },
    { input: { radii: { card: 65 } }, label: "oversized radius" },
    { input: { motion: { durationMs: 10_001 } }, label: "oversized duration" },
    { input: { motion: { amplitude: 101 } }, label: "oversized amplitude" },
    { input: { motion: { opacity: 1.01 } }, label: "opacity above one" }
  ])("rejects $label", ({ input }) => {
    const schema = requiredExport(
      publicContracts.publicThemeConfigSchema,
      "publicThemeConfigSchema"
    );

    expect(schema.safeParse(input).success).toBe(false);
  });
});

describe("resolvePublicTheme", () => {
  it("returns a normalized built-in theme and validation issues for invalid persisted data", () => {
    const resolve = requiredExport(publicContracts.resolvePublicTheme, "resolvePublicTheme");
    const builtIn = requiredExport(publicContracts.defaultPublicTheme, "defaultPublicTheme");

    const result = resolve({ mode: "dark", motion: { durationMs: -40 } });

    expect(result.data).toEqual(builtIn);
    expect(result.issues.length).toBeGreaterThan(0);
    expect(result.issues.some((issue) => issue.path.join(".") === "mode")).toBe(true);
  });
});
