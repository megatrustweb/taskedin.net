import { defaultPublicTheme, type PublicThemeConfig } from "@taskedin/shared-types-validation";
import { describe, expect, it } from "vitest";

import { projectCustomCodeTheme } from "./custom-code-theme";

describe("custom-code theme projection", () => {
  it("projects only approved document variables from a validated theme", () => {
    const theme: PublicThemeConfig = {
      ...defaultPublicTheme,
      semanticColors: {
        ...defaultPublicTheme.semanticColors,
        primary: "#112233",
        secondary: "#445566"
      },
      spacing: { ...defaultPublicTheme.spacing, md: 18 },
      containers: { ...defaultPublicTheme.containers, contentMaxWidth: 1280 }
    };

    expect(projectCustomCodeTheme(theme, "en")).toEqual({
      colorPrimary: "#112233",
      colorSecondary: "#445566",
      colorSurface: "#ffffff",
      colorSurfaceDefault: "#f8fafc",
      colorSurfaceSoft: "#f7f5fa",
      colorTextPrimary: "#25212a",
      colorTextMuted: "#6f6878",
      fontBody: "Inter, Arial, sans-serif",
      fontHeading: "Montserrat Alternates, Montserrat, Arial, sans-serif",
      spaceXs: "4px",
      spaceSm: "8px",
      spaceMd: "18px",
      spaceLg: "24px",
      spaceXl: "40px",
      contentMaxWidth: "1280px"
    });
  });

  it("uses the Arabic font role and safe defaults for invalid persisted input", () => {
    expect(projectCustomCodeTheme({ unsafe: "url(https://attacker.example)" }, "ar")).toMatchObject(
      {
        colorPrimary: defaultPublicTheme.semanticColors.primary,
        fontBody: "system-ui, Tahoma, Arial, sans-serif",
        fontHeading: "system-ui, Tahoma, Arial, sans-serif"
      }
    );
    expect(Object.keys(projectCustomCodeTheme(defaultPublicTheme, "ar"))).not.toContain("unsafe");
  });
});
