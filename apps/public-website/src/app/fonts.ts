import { Inter, Montserrat_Alternates, Noto_Sans_Arabic } from "next/font/google";

export const inter = Inter({
  display: "swap",
  preload: false,
  subsets: ["latin"],
  variable: "--font-inter",
  weight: ["400", "500", "600", "700"]
});

export const montserratAlternates = Montserrat_Alternates({
  display: "swap",
  preload: false,
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["400", "500", "600", "700"]
});

export const notoSansArabic = Noto_Sans_Arabic({
  display: "swap",
  preload: false,
  subsets: ["arabic"],
  variable: "--font-arabic",
  weight: ["400", "500", "600", "700"]
});

export const publicFontVariables = [
  inter.variable,
  montserratAlternates.variable,
  notoSansArabic.variable
].join(" ");
