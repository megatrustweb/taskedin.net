import type { SupportedLanguage } from "./types";

export const DOWNLOAD_LANGUAGE_COOKIE = "taskedin.public.download-language.v1";

// Keep locale negotiation local to store links. Public content routes still own their language.
export function downloadLanguage(
  requested: string | null,
  preference: string | undefined,
  acceptLanguage: string | null
): SupportedLanguage {
  if (requested === "ar" || requested === "en") return requested;
  if (preference === "ar" || preference === "en") return preference;
  let best: SupportedLanguage = "ar";
  let weight = 0;
  for (const part of (acceptLanguage ?? "").split(",")) {
    const match =
      /^\s*(ar|en)(?:-[a-z0-9]{1,8})*\s*(?:;\s*q=(0(?:\.\d{0,3})?|1(?:\.0{0,3})?))?\s*$/i.exec(
        part
      );
    if (!match) continue;
    const quality = Number(match[2] ?? 1);
    if (quality <= weight) continue;
    best = match[1]!.toLowerCase() === "en" ? "en" : "ar";
    weight = quality;
  }
  return best;
}
