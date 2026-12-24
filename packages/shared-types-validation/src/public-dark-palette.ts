import { resolvePublicTheme, type PublicThemeConfig } from "./public-theme.ts";

type Rgb = readonly [red: number, green: number, blue: number];

export type PublicDarkPalette = Readonly<{
  canvas: string;
  danger: string;
  dangerBorder: string;
  dangerSurface: string;
  gradientBrand: string;
  gradientSurface: string;
  info: string;
  infoBorder: string;
  infoSurface: string;
  line: string;
  lineStrong: string;
  onBrand: string;
  overlay: string;
  primary: string;
  primaryStrong: string;
  scrim: string;
  secondary: string;
  section: string;
  shadowCard: string;
  shadowFloating: string;
  success: string;
  successBorder: string;
  successSurface: string;
  surface: string;
  surfaceElevated: string;
  surfaceInset: string;
  surfaceSoft: string;
  textDisabled: string;
  textMuted: string;
  textPrimary: string;
  textSubtle: string;
  warning: string;
  warningBorder: string;
  warningSurface: string;
}>;

const requiredAccentBackgrounds = ["#0e0c12", "#2a2432", "#17121c"] as const;

export function normalizePublicHexColor(value: string) {
  if (!/^#[0-9a-f]{6}$/i.test(value)) {
    throw new TypeError("Expected a six-digit hexadecimal color");
  }
  return value.toLowerCase();
}

function hexToRgb(value: string): Rgb {
  const normalized = normalizePublicHexColor(value);
  return [
    Number.parseInt(normalized.slice(1, 3), 16),
    Number.parseInt(normalized.slice(3, 5), 16),
    Number.parseInt(normalized.slice(5, 7), 16)
  ];
}

function rgbToHex([red, green, blue]: Rgb) {
  return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function linearChannel(channel: number) {
  const srgb = channel / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(value: string) {
  const [red, green, blue] = hexToRgb(value);
  return 0.2126 * linearChannel(red) + 0.7152 * linearChannel(green) + 0.0722 * linearChannel(blue);
}

export function contrastRatio(first: string, second: string) {
  const firstLuminance = relativeLuminance(first);
  const secondLuminance = relativeLuminance(second);
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

function mixWithWhite(value: string, whitePercentage: number) {
  const ratio = whitePercentage / 100;
  const [red, green, blue] = hexToRgb(value);
  const mixChannel = (channel: number) => Math.round(channel + (255 - channel) * ratio);
  return rgbToHex([mixChannel(red), mixChannel(green), mixChannel(blue)]);
}

export function derivePublicDarkAccent(value: string, initialWhiteMix: number) {
  if (!Number.isFinite(initialWhiteMix) || initialWhiteMix < 0 || initialWhiteMix > 100) {
    throw new RangeError("Initial white mix must be between 0 and 100");
  }

  const color = normalizePublicHexColor(value);
  for (let whitePercentage = initialWhiteMix; whitePercentage <= 100; whitePercentage += 2) {
    const candidate = mixWithWhite(color, Math.min(whitePercentage, 100));
    if (
      requiredAccentBackgrounds.every((background) => contrastRatio(candidate, background) >= 4.5)
    ) {
      return candidate;
    }
  }

  return "#ffffff";
}

export function derivePublicDarkPalette(theme: PublicThemeConfig): PublicDarkPalette {
  const safeTheme = resolvePublicTheme(theme).data;
  const colors = safeTheme.darkColors;
  const surface = colors?.surface ?? "#1b1721";
  const surfaceSoft = colors?.surfaceSoft ?? "#211c28";
  const primary = colors?.primary ?? derivePublicDarkAccent(safeTheme.semanticColors.primary, 28);
  const secondary =
    colors?.secondary ?? derivePublicDarkAccent(safeTheme.semanticColors.secondary, 14);

  return {
    canvas: colors?.canvas ?? "#121017",
    danger: "#ff8d9b",
    dangerBorder: "rgb(255 141 155 / 38%)",
    dangerSurface: "rgb(255 141 155 / 14%)",
    gradientBrand: `linear-gradient(135deg, ${primary} 0%, ${colors?.accent ?? secondary} 100%)`,
    gradientSurface: `linear-gradient(180deg, ${surface} 0%, ${surfaceSoft} 100%)`,
    info: "#8ebbf5",
    infoBorder: "rgb(142 187 245 / 38%)",
    infoSurface: "rgb(142 187 245 / 14%)",
    line: "rgb(255 255 255 / 14%)",
    lineStrong: "rgb(255 255 255 / 24%)",
    onBrand: colors?.onBrand ?? "#17121c",
    overlay: "rgb(6 4 9 / 72%)",
    primary,
    primaryStrong: primary,
    scrim: "rgb(6 4 9 / 58%)",
    secondary,
    section: colors?.section ?? "#16131b",
    shadowCard: "0px 8px 32px 0px rgb(0 0 0 / 0.38)",
    shadowFloating: "0px 16px 48px 0px rgb(0 0 0 / 0.52)",
    success: "#79d49b",
    successBorder: "rgb(121 212 155 / 38%)",
    successSurface: "rgb(121 212 155 / 14%)",
    surface,
    surfaceElevated: colors?.surfaceElevated ?? "#2a2432",
    surfaceInset: colors?.surfaceInset ?? "#0e0c12",
    surfaceSoft,
    textDisabled: "#958b9e",
    textMuted: colors?.textMuted ?? "#c6bdcc",
    textPrimary: colors?.textPrimary ?? "#f7f3fa",
    textSubtle: colors?.textSubtle ?? "#958b9e",
    warning: "#f3c56b",
    warningBorder: "rgb(243 197 107 / 38%)",
    warningSurface: "rgb(243 197 107 / 14%)"
  };
}
