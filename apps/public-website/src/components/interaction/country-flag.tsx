import type { CountryOption } from "../../lib/countries";

// Shared by the contact and quote forms. Detect shaping once, without a user-agent
// check or reading any pixels. A system that renders separate regional letters gets ISO badges.
function supportsFlagPairs() {
  if (typeof document === "undefined") return false;
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return false;
  context.font = '24px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", emoji';
  const joined = context.measureText("🇪🇬").width;
  const separate = context.measureText("🇪").width + context.measureText("🇬").width;
  return joined > 0 && joined < separate - 1;
}

let hasFlags: boolean | undefined;
const regionalA = 0x1f1e6;

export function flagPair(code: CountryOption["code"]) {
  const offset = regionalA - "A".charCodeAt(0);
  return String.fromCodePoint(offset + code.charCodeAt(0), offset + code.charCodeAt(1));
}

export function CountryFlag({ code }: Readonly<Pick<CountryOption, "code">>) {
  // Delay the canvas measurement until a menu or a selected flag is first shown.
  hasFlags ??= supportsFlagPairs();
  return hasFlags ? (
    <span data-flag-emoji dir="ltr">
      {flagPair(code)}
    </span>
  ) : (
    <span data-flag-fallback dir="ltr">
      {code}
    </span>
  );
}
