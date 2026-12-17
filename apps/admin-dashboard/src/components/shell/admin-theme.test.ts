import { describe, expect, it } from "vitest";
import { ADMIN_THEME_DEFAULTS, buildAdminThemeStyle, resolveAdminTheme } from "./admin-theme";

describe("admin theme", () => {
  it("routes local media library logos through the current Admin host", () => {
    const logo = {
      id: "icon",
      fileName: "icon.png",
      mimeType: "image/png",
      fileSize: 100,
      storageProvider: "local",
      storageKey: "icon.png",
      publicUrl: "http://localhost:4000/uploads/icon.png",
      category: "IMAGE" as const,
      fileType: "IMAGE" as const,
      createdAt: "2026-08-04T00:00:00.000Z",
      updatedAt: "2026-08-04T00:00:00.000Z"
    };
    expect(
      resolveAdminTheme({ id: "brand", primaryLogoMediaId: logo.id, brandNameEn: "Brand" }, null, [
        logo
      ]).logoUrl
    ).toBe("/uploads/icon.png");
  });

  it("uses safe CMS branding and prefers the public-header light logo", () => {
    const theme = resolveAdminTheme(
      {
        id: "brand-1",
        brandNameEn: "Taskedin CMS",
        primaryColor: "#71509C",
        secondaryColor: "#6ebbb9",
        backgroundColor: "#ffffff",
        textColor: "#25212a",
        fontFamily: "Montserrat",
        buttonRadius: "8px",
        lightLogoMediaId: "header-logo-1",
        primaryLogoMediaId: "logo-1"
      },
      {
        id: "site-1",
        defaultLanguage: "AR",
        maintenanceMode: false,
        siteUrl: "https://taskedin.test"
      },
      [
        {
          id: "header-logo-1",
          storageProvider: "local",
          storageKey: "brand/header-logo.png",
          fileName: "header-logo.png",
          publicUrl: "https://cdn.taskedin.test/header-logo.png",
          mimeType: "image/png",
          fileSize: 100,
          category: "IMAGE",
          fileType: "IMAGE",
          createdAt: "2026-08-04T00:00:00.000Z",
          updatedAt: "2026-08-04T00:00:00.000Z"
        },
        {
          id: "logo-1",
          storageProvider: "local",
          storageKey: "brand/logo.png",
          fileName: "logo.png",
          publicUrl: "https://cdn.taskedin.test/logo.png",
          mimeType: "image/png",
          fileSize: 100,
          category: "IMAGE",
          fileType: "IMAGE",
          createdAt: "2026-08-04T00:00:00.000Z",
          updatedAt: "2026-08-04T00:00:00.000Z"
        }
      ]
    );

    expect(theme).toMatchObject({
      brandName: "Taskedin CMS",
      primaryColor: "#71509c",
      fontStack: "Montserrat, Inter, ui-sans-serif, system-ui, sans-serif",
      buttonRadius: "8px",
      logoUrl: "https://cdn.taskedin.test/header-logo.png",
      siteUrl: "https://taskedin.test/"
    });
  });

  it("falls back field-by-field for unsafe values", () => {
    const theme = resolveAdminTheme(
      {
        id: "brand-2",
        brandNameEn: "   ",
        primaryColor: "red; background:url(javascript:alert(1))",
        secondaryColor: "#12345",
        backgroundColor: "transparent",
        textColor: "var(--unsafe)",
        fontFamily: "Unknown Remote Font",
        buttonRadius: "999px",
        primaryLogoMediaId: "logo-2"
      },
      {
        id: "site-2",
        defaultLanguage: "EN",
        maintenanceMode: false,
        siteUrl: "javascript:alert(1)"
      },
      []
    );

    expect(theme).toEqual(ADMIN_THEME_DEFAULTS);
  });

  it("builds the shell CSS-variable contract", () => {
    const style = buildAdminThemeStyle(ADMIN_THEME_DEFAULTS);

    expect(style).toMatchObject({
      "--admin-brand-primary": "#71509c",
      "--admin-secondary": "#6ebbb9",
      "--admin-brand-background-light": "#ffffff",
      "--admin-brand-text-light": "#25212a",
      "--admin-font-family": "Inter, ui-sans-serif, system-ui, sans-serif",
      "--admin-button-radius": "6px"
    });
    expect(style).not.toHaveProperty("--admin-background");
    expect(style).not.toHaveProperty("--admin-text");
  });

  it("selects the localized brand name without coupling to the public default language", () => {
    const branding = {
      id: "brand-localized",
      brandNameAr: "تاسكد إن",
      brandNameEn: "Taskedin"
    };
    const siteSettings = {
      id: "site-localized",
      defaultLanguage: "EN" as const,
      maintenanceMode: false
    };

    expect(resolveAdminTheme(branding, siteSettings, [], "ar").brandName).toBe("تاسكد إن");
    expect(resolveAdminTheme(branding, siteSettings, [], "en").brandName).toBe("Taskedin");
    expect(siteSettings.defaultLanguage).toBe("EN");
  });
});
