import { useEffect, useState } from "react";
import type { CountryOption } from "../../lib/countries";

// Shared by the contact and quote forms. Detect shaping once, without a user-agent
// check or reading any pixels. Do not fetch the local font when the system renders flags.
function supportsFlagPairs() {
  if (typeof document === "undefined") return false;
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return false;
  context.font = '24px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", emoji';
  const joined = context.measureText("🇪🇬").width;
  const separate = context.measureText("🇪").width + context.measureText("🇬").width;
  return joined > 0 && joined < separate - 1;
}

type FlagMode = "native" | "local" | "iso";
let flagMode: Promise<FlagMode> | undefined;
const regionalA = 0x1f1e6;

export function flagPair(code: CountryOption["code"]) {
  const offset = regionalA - "A".charCodeAt(0);
  return String.fromCodePoint(offset + code.charCodeAt(0), offset + code.charCodeAt(1));
}

async function resolveFlagMode(): Promise<FlagMode> {
  if (supportsFlagPairs()) return "native";
  if (!document.fonts?.load) return "iso";
  try {
    const loaded = await document.fonts.load('400 20px "Taskedin Country Flags"', flagPair("EG"));
    return loaded.length ? "local" : "iso";
  } catch {
    return "iso";
  }
}

// Share the one-time font check across all options and both form types.
export function useCountryFlags(visible: boolean) {
  const [mode, setMode] = useState<FlagMode>("iso");
  useEffect(() => {
    if (!visible || mode !== "iso") return;
    let cancelled = false;
    flagMode ??= resolveFlagMode();
    void flagMode.then((next) => {
      if (!cancelled) setMode(next);
    });
    return () => {
      cancelled = true;
    };
  }, [visible, mode]);
  return mode;
}

export function CountryFlag({
  code,
  mode = "iso"
}: Readonly<Pick<CountryOption, "code"> & { mode?: FlagMode }>) {
  return mode !== "iso" ? (
    <span data-flag-emoji={mode} dir="ltr">
      {flagPair(code)}
    </span>
  ) : (
    <span data-flag-fallback dir="ltr">
      {code}
    </span>
  );
}
