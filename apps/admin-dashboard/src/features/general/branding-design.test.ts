import { describe, expect, it } from "vitest";
import {
  defaultPublicTheme,
  publicThemeConfigSchema,
  resolvePublicTheme
} from "@taskedin/shared-types-validation";
import { adminDocumentColors } from "../../components/shell/use-admin-branding";
import type { BrandingSnapshot, MediaFile } from "../../lib/types";
import { restoreBrandMedia, identityDefaults } from "./branding-defaults";
import { brandColors, resetBrandDesign, swatches, updateBrandColor } from "./branding-design";
import { generalPatch } from "./site-data";

const theme = defaultPublicTheme;
const saved: BrandingSnapshot = {
  id: "brand",
  updatedAt: "2026-12-12T10:00:00.000Z",
  themeConfig: theme,
  primaryLogoMediaId: "logo",
  defaultSeoDescription: "Keep this",
  headerConfig: { version: 1 }
};

describe("Branding design", () => {
  it("resolves known library defaults and retains ambiguous references without clearing SEO", () => {
    const media = (id: string, fileName: string, titleEn: string): MediaFile => ({
      id,
      fileName,
      titleEn,
      fileType: "IMAGE",
      storageProvider: "local",
      storageKey: id,
      mimeType: "image/png",
      fileSize: 10,
      category: "LOGO",
      createdAt: saved.updatedAt,
      updatedAt: saved.updatedAt
    });
    const original = { ...saved, lightLogoMediaId: "existing" };
    const { next, missing } = restoreBrandMedia(
      { ...original, primaryLogoMediaId: "edited" },
      original,
      [
        media("logo-a", "taskedin-logo.png", "Taskedin logo"),
        media("logo-b", "taskedin-logo.png", "Taskedin logo"),
        media("symbol", "renamed.png", "Taskedin symbol")
      ]
    );
    expect(next.primaryLogoMediaId).toBe("symbol");
    expect(next.lightLogoMediaId).toBe("existing");
    expect(missing).toContain("lightLogoMediaId");
    expect({ ...next, ...identityDefaults }).toMatchObject({
      defaultSeoDescription: "Keep this",
      brandSlug: "taskedin",
      darkLogoMediaId: null
    });
  });

  it("resets one language without affecting the other or user presets", () => {
    const custom = publicThemeConfigSchema.parse({
      ...theme,
      colorPresets: ["#aabbcc"],
      typeScale: { ...theme.typeScale, body: { fontSize: 20, lineHeight: 34, fontWeight: 600 } },
      typeScaleAr: { ...theme.typeScale, body: { fontSize: 18, lineHeight: 30, fontWeight: 500 } }
    });
    const en = resetBrandDesign(saved, custom, "type", "en");
    const ar = resetBrandDesign(saved, custom, "type", "ar");
    expect(en.themeConfig.typeScale).toEqual(theme.typeScale);
    expect(en.themeConfig.typeScaleAr).toEqual(custom.typeScaleAr);
    expect(ar.themeConfig.typeScale).toEqual(custom.typeScale);
    expect(ar.themeConfig.typeScaleAr).toEqual(theme.typeScale);
    expect(resetBrandDesign(saved, custom, "all").themeConfig.colorPresets).toEqual(["#aabbcc"]);
  });
  it.each(["light", "dark"] as const)(
    "round-trips every visible %s role through the API schema",
    (scheme) => {
      for (const role of swatches.flat()) {
        if (scheme === "light" && (role === "section" || role === "surfaceElevated")) continue;
        const next = updateBrandColor(saved, theme, scheme, role, "#123abc");
        const patch = generalPatch(
          { kind: "branding", value: next },
          { kind: "branding", value: saved }
        );
        expect(patch).not.toHaveProperty("headerConfig");
        expect(patch).not.toHaveProperty("primaryLogoMediaId");
        expect(patch).not.toHaveProperty("defaultSeoDescription");
        expect(patch.expectedUpdatedAt).toBe(saved.updatedAt);
        const parsed = publicThemeConfigSchema.parse(Reflect.get(patch, "themeConfig"));
        expect(brandColors(parsed, scheme)[role], role).toBe("#123abc");
      }
    }
  );

  it("links inherited gradients and decorations until explicitly customized", () => {
    const next = updateBrandColor(saved, theme, "light", "secondary", "#337799");
    expect(next.accentColor).toBe("#337799");
    const parsed = publicThemeConfigSchema.parse(next.themeConfig);
    expect(brandColors(parsed, "light").decorationSecondary).toBe("#337799");
    const custom = updateBrandColor(next, parsed, "light", "accent", "#abcdef");
    const edited = updateBrandColor(
      custom,
      publicThemeConfigSchema.parse(custom.themeConfig),
      "light",
      "secondary",
      "#123456"
    );
    expect(edited.accentColor).toBe("#abcdef");
  });

  it("preserves unrelated settings while restoring individual schemes and typography", () => {
    const custom = publicThemeConfigSchema.parse({
      ...theme,
      darkColors: { primary: "#eecc99" },
      lightEffects: { decorationSecondary: "#cc9988" },
      containers: { ...theme.containers, contentMaxWidth: 1200 },
      typeScale: { ...theme.typeScale, body: { fontSize: 17, lineHeight: 25, fontWeight: 600 } }
    });
    const next = resetBrandDesign(saved, custom, "dark");
    expect(next.themeConfig.darkColors).toBeUndefined();
    expect(next.themeConfig.typeScale).toEqual(custom.typeScale);
    expect(next.themeConfig.lightEffects).toEqual(custom.lightEffects);
    const all = resetBrandDesign(saved, custom, "all");
    expect(all.themeConfig).toEqual({ ...theme, containers: custom.containers });
    expect(all.primaryLogoMediaId).toBe("logo");
    expect(all.buttonRadius).toBe("12px");
    expect(all.defaultSeoDescription).toBe("Keep this");
  });

  it("maps edited palette roles to the dashboard while preserving stock neutrals", () => {
    expect(adminDocumentColors(saved)).not.toHaveProperty("--admin-dark-surface");
    expect(
      adminDocumentColors({
        ...saved,
        themeConfig: {
          ...theme,
          darkColors: { primary: "#ffaaee", surface: "#111222", textPrimary: "#fedcba" },
          semanticColors: { ...theme.semanticColors, textMuted: "#998877" }
        }
      })
    ).toMatchObject({
      "--admin-dark-primary-strong": "#ffaaee",
      "--admin-dark-surface": "#111222",
      "--admin-dark-text": "#fedcba",
      "--admin-light-muted": "#998877"
    });
  });

  it.each([
    { darkColors: { canvas: "url(invalid)" } },
    { lightEffects: { font: "unsafe" } },
    { darkColors: { primary: "#12345" } }
  ])("rejects invalid overrides", (unsafe) => {
    expect(publicThemeConfigSchema.safeParse(unsafe).success).toBe(false);
    expect(resolvePublicTheme(unsafe).data).toEqual(theme);
  });
});
