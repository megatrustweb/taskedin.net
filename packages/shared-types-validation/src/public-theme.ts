import { z } from "zod";

import {
  publicBackgroundPresets,
  publicMotionProfiles,
  publicSectionMotions,
  publicWindowClasses
} from "./public-theme-values.ts";

export {
  publicBackgroundPresets,
  publicMotionProfiles,
  publicSectionMotions,
  publicWindowClasses
} from "./public-theme-values.ts";

export const publicWindowClassSchema = z.enum(publicWindowClasses);
export const publicMotionProfileSchema = z.enum(publicMotionProfiles);
export const publicSectionMotionSchema = z.enum(publicSectionMotions);
export const publicBackgroundPresetSchema = z.enum(publicBackgroundPresets);

const hexColorSchema = z.string().regex(/^#[0-9a-f]{6}$/);
const spacingValueSchema = z.number().min(0).max(160);
const sectionPaddingValueSchema = z.number().min(0).max(240);
const radiusValueSchema = z.number().min(0).max(64);

const semanticColorsSchema = z
  .object({
    primary: hexColorSchema.default("#71509c"),
    secondary: hexColorSchema.default("#6ebbb9"),
    textPrimary: hexColorSchema.default("#25212a"),
    textMuted: hexColorSchema.default("#6f6878"),
    surface: hexColorSchema.default("#ffffff"),
    surfaceDefault: hexColorSchema.default("#f8fafc"),
    surfaceSoft: hexColorSchema.default("#f7f5fa")
  })
  .strict()
  .prefault({});

// Missing overrides follow their semantic role so existing themes remain live.
const lightEffectsSchema = z.strictObject({
  ratingStar: hexColorSchema.optional(),
  trustpilot: hexColorSchema.optional(),
  decorationPrimary: hexColorSchema.optional(),
  decorationSecondary: hexColorSchema.optional(),
  onBrand: hexColorSchema.optional(),
  textSubtle: hexColorSchema.optional(),
  surfaceInset: hexColorSchema.optional(),
  footerSurface: hexColorSchema.optional()
});

const darkColorsSchema = lightEffectsSchema.extend({
  primary: hexColorSchema.optional(),
  secondary: hexColorSchema.optional(),
  accent: hexColorSchema.optional(),
  textPrimary: hexColorSchema.optional(),
  textMuted: hexColorSchema.optional(),
  surface: hexColorSchema.optional(),
  surfaceSoft: hexColorSchema.optional(),
  surfaceElevated: hexColorSchema.optional(),
  section: hexColorSchema.optional(),
  canvas: hexColorSchema.optional()
});

const gradientSchema = z
  .object({
    from: hexColorSchema,
    to: hexColorSchema,
    angleDegrees: z.number().min(0).max(360)
  })
  .strict();

const gradientsSchema = z
  .object({
    brand: gradientSchema.default({
      from: "#71509c",
      to: "#6ebbb9",
      angleDegrees: 135
    }),
    surface: gradientSchema.default({
      from: "#ffffff",
      to: "#f7f5fa",
      angleDegrees: 180
    })
  })
  .strict()
  .prefault({});

export const publicFontRoleFamilies = {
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
} as const;

export const publicFontRoleTokens = [
  "montserratAlternates",
  "inter",
  "systemArabic",
  "deviceArabic"
] as const;

const englishFontRolesSchema = z
  .object({
    body: z.enum(["inter", "montserratAlternates"]),
    display: z.enum(["montserratAlternates", "inter"])
  })
  .strict();
const arabicFontRolesSchema = z
  .object({
    body: z.enum(["systemArabic", "deviceArabic"]),
    display: z.enum(["systemArabic", "deviceArabic"])
  })
  .strict();

const fontRolesSchema = z
  .object({
    en: englishFontRolesSchema.default({ body: "inter", display: "montserratAlternates" }),
    ar: arabicFontRolesSchema.default({ body: "systemArabic", display: "systemArabic" })
  })
  .strict()
  .prefault({});

const typeStyleSchema = z
  .object({
    fontSize: z.number().min(10).max(96),
    lineHeight: z.number().min(10).max(128),
    fontWeight: z.union([z.literal(400), z.literal(500), z.literal(600), z.literal(700)])
  })
  .strict();

const typeScaleSchema = z
  .object({
    display: typeStyleSchema.default({ fontSize: 64, lineHeight: 72, fontWeight: 700 }),
    headline: typeStyleSchema.default({ fontSize: 40, lineHeight: 48, fontWeight: 700 }),
    title: typeStyleSchema.default({ fontSize: 24, lineHeight: 32, fontWeight: 600 }),
    body: typeStyleSchema.default({ fontSize: 16, lineHeight: 26, fontWeight: 400 }),
    label: typeStyleSchema.default({ fontSize: 14, lineHeight: 20, fontWeight: 500 })
  })
  .strict();

const spacingSchema = z
  .object({
    xs: spacingValueSchema.default(4),
    sm: spacingValueSchema.default(8),
    md: spacingValueSchema.default(16),
    lg: spacingValueSchema.default(24),
    xl: spacingValueSchema.default(40),
    section: spacingValueSchema.default(80)
  })
  .strict()
  .prefault({});

const windowSpacingSchema = z
  .object({
    compact: spacingValueSchema.default(16),
    medium: spacingValueSchema.default(24),
    expanded: spacingValueSchema.default(32),
    large: spacingValueSchema.default(40),
    extraLarge: spacingValueSchema.default(48)
  })
  .strict()
  .prefault({});

const sectionPaddingSchema = z
  .object({
    compact: sectionPaddingValueSchema.default(48),
    medium: sectionPaddingValueSchema.default(64),
    expanded: sectionPaddingValueSchema.default(80),
    large: sectionPaddingValueSchema.default(96),
    extraLarge: sectionPaddingValueSchema.default(112)
  })
  .strict()
  .prefault({});

const containersSchema = z
  .object({
    contentMaxWidth: z.number().min(320).max(1920).default(1440),
    gutters: windowSpacingSchema
  })
  .strict()
  .prefault({});

const radiiSchema = z
  .object({
    small: radiusValueSchema.default(8),
    control: radiusValueSchema.default(12),
    card: radiusValueSchema.default(24),
    pill: radiusValueSchema.default(32)
  })
  .strict()
  .prefault({});

const shadowTokenSchema = z
  .object({
    x: z.number().min(-64).max(64),
    y: z.number().min(-64).max(64),
    blur: z.number().min(0).max(128),
    spread: z.number().min(-32).max(64),
    color: hexColorSchema,
    opacity: z.number().min(0).max(1)
  })
  .strict();

const shadowsSchema = z
  .object({
    card: shadowTokenSchema.default({
      x: 0,
      y: 8,
      blur: 32,
      spread: 0,
      color: "#25212a",
      opacity: 0.1
    }),
    floating: shadowTokenSchema.default({
      x: 0,
      y: 16,
      blur: 48,
      spread: 0,
      color: "#25212a",
      opacity: 0.16
    })
  })
  .strict()
  .prefault({});

const responsiveProfileSchema = z
  .object({
    breakpoints: z
      .object({
        medium: z.literal(600).default(600),
        expanded: z.literal(840).default(840),
        large: z.literal(1200).default(1200),
        extraLarge: z.literal(1600).default(1600)
      })
      .strict()
      .prefault({})
  })
  .strict()
  .prefault({});

const motionSchema = z
  .object({
    profile: publicMotionProfileSchema.default("standard"),
    durationMs: z.number().int().min(0).max(10_000).default(400),
    amplitude: z.number().min(0).max(100).default(12),
    opacity: z.number().min(0).max(1).default(1)
  })
  .strict()
  .prefault({});

const backgroundPresetsSchema = z
  .object({
    page: publicBackgroundPresetSchema.default("none"),
    section: publicBackgroundPresetSchema.default("soft")
  })
  .strict()
  .prefault({});

export const publicThemeConfigSchema = z
  .object({
    version: z.literal(1).default(1),
    mode: z.literal("light").default("light"),
    semanticColors: semanticColorsSchema,
    lightEffects: lightEffectsSchema.optional(),
    darkColors: darkColorsSchema.optional(),
    gradients: gradientsSchema,
    fontRoles: fontRolesSchema,
    typeScale: typeScaleSchema.prefault({}),
    typeScaleAr: typeScaleSchema.optional(),
    colorPresets: z
      .array(hexColorSchema)
      .max(24)
      .refine((values) => new Set(values).size === values.length)
      .optional(),
    spacing: spacingSchema,
    containers: containersSchema,
    sectionPadding: sectionPaddingSchema,
    radii: radiiSchema,
    shadows: shadowsSchema,
    responsiveProfile: responsiveProfileSchema,
    motion: motionSchema,
    backgroundPresets: backgroundPresetsSchema
  })
  .strict();

export type PublicThemeConfig = z.infer<typeof publicThemeConfigSchema>;

export const defaultPublicTheme: PublicThemeConfig = publicThemeConfigSchema.parse({});

export function publicTypeScale(theme: PublicThemeConfig, language: "en" | "ar") {
  return language === "ar" ? (theme.typeScaleAr ?? theme.typeScale) : theme.typeScale;
}

export function publicLightEffects(theme: PublicThemeConfig) {
  return {
    ratingStar: theme.lightEffects?.ratingStar ?? "#ff9900",
    trustpilot: theme.lightEffects?.trustpilot ?? "#00b67a",
    decorationPrimary: theme.lightEffects?.decorationPrimary ?? theme.semanticColors.primary,
    decorationSecondary: theme.lightEffects?.decorationSecondary ?? theme.semanticColors.secondary,
    onBrand: theme.lightEffects?.onBrand ?? "#ffffff",
    textSubtle: theme.lightEffects?.textSubtle ?? "#756d7f",
    surfaceInset: theme.lightEffects?.surfaceInset ?? "#f2eff5",
    footerSurface: theme.lightEffects?.footerSurface ?? "#000000"
  };
}

export type PublicConfigResolution<T> = {
  data: T;
  issues: z.ZodIssue[];
};

export function resolvePublicTheme(input: unknown): PublicConfigResolution<PublicThemeConfig> {
  const parsed = publicThemeConfigSchema.safeParse(input);
  if (parsed.success) {
    return { data: parsed.data, issues: [] };
  }

  return { data: defaultPublicTheme, issues: parsed.error.issues };
}
