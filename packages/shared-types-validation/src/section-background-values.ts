// A small browser-safe contract shared with the write schema. An omitted layer
// preserves the renderer's design. An empty decoration list clears its artwork.
export const sectionDecorationKinds = [
  "gridDots",
  "grid",
  "sineGrid",
  "leftOrb",
  "rightOrb",
  "floatingShapes",
  "gradientGlow",
  "soft",
  "magneticGlow",
  "splitGlow",
  "gravity",
  "antigravity",
  "stars",
  "halo",
  "rings",
  "mesh",
  "fallingRays",
  "scrollMask"
] as const;
export type SectionDecorationKind = (typeof sectionDecorationKinds)[number];
export type SectionGradientStop = { color: string; position: number };
export type SectionFill =
  | { type: "solid"; color: string }
  | { type: "linear"; angle: number; stops: SectionGradientStop[] }
  | { type: "radial"; x: number; y: number; stops: SectionGradientStop[] };
export type SectionDecoration = {
  kind: SectionDecorationKind;
  color: string;
  opacity: number;
  scale: number;
  animated: boolean;
  reverse?: boolean;
};
export type SectionBackground = {
  version?: 1;
  fill?: SectionFill;
  decorations?: SectionDecoration[];
};

function record(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function fields(value: Record<string, unknown>, keys: string[]) {
  return (
    Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key))
  );
}

function color(value: unknown) {
  return typeof value === "string" && value.length === 7 && /^#[0-9a-f]{6}$/i.test(value);
}

function integer(value: unknown, min = 0, max = 100): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

function stops(value: unknown) {
  if (!Array.isArray(value) || value.length < 2 || value.length > 5) return false;
  let last = -1;
  for (const item of value) {
    if (!record(item) || !fields(item, ["position", "color"]) || !color(item.color)) return false;
    if (!integer(item.position) || item.position <= last) return false;
    last = item.position;
  }
  return true;
}

function validFill(value: unknown): value is SectionFill {
  if (!record(value)) return false;
  switch (value.type) {
    case "solid":
      return fields(value, ["type", "color"]) && color(value.color);
    case "linear":
      return (
        fields(value, ["type", "angle", "stops"]) &&
        integer(value.angle, 0, 360) &&
        stops(value.stops)
      );
    case "radial":
      return (
        fields(value, ["type", "x", "y", "stops"]) &&
        integer(value.x) &&
        integer(value.y) &&
        stops(value.stops)
      );
    default:
      return false;
  }
}

function validDecorations(value: unknown) {
  if (!Array.isArray(value) || value.length > 4) return false;
  const seen = new Set<string>();
  for (const entry of value) {
    if (!record(entry)) return false;
    const keys = ["kind", "color", "opacity", "scale", "animated"];
    if (entry.kind === "scrollMask" && typeof entry.reverse === "boolean") keys.push("reverse");
    if (!fields(entry, keys)) return false;
    const { kind, color: tint, opacity, scale, animated } = entry;
    if (
      typeof kind !== "string" ||
      !sectionDecorationKinds.some((key) => key === kind) ||
      seen.has(kind)
    )
      return false;
    if (
      !color(tint) ||
      !integer(opacity) ||
      !integer(scale, 25, 200) ||
      typeof animated !== "boolean"
    )
      return false;
    seen.add(kind);
  }
  return true;
}

export function isSectionBackground(value: unknown): value is SectionBackground {
  if (
    !record(value) ||
    Object.keys(value).some((key) => !["version", "fill", "decorations"].includes(key))
  )
    return false;
  if (Object.hasOwn(value, "version") && value.version !== 1) return false;
  const hasFill = Object.hasOwn(value, "fill");
  const hasDecorations = Object.hasOwn(value, "decorations");
  return (
    (hasFill || hasDecorations) &&
    (!hasFill || validFill(value.fill)) &&
    (!hasDecorations || validDecorations(value.decorations))
  );
}

export function readSectionBackground(value: unknown): SectionBackground | undefined {
  return isSectionBackground(value) ? value : undefined;
}

export function sectionFillCss(fill: SectionFill): string {
  // Draft frames can receive partial data before a save. Never interpolate
  // arbitrary strings, CSS expressions, URLs or class names from the CMS.
  if (!validFill(fill)) return "transparent";
  if (fill.type === "solid") return fill.color;
  const colors = fill.stops.map(({ color, position }) => `${color} ${position}%`).join(", ");
  return fill.type === "linear"
    ? `linear-gradient(${fill.angle}deg, ${colors})`
    : `radial-gradient(circle at ${fill.x}% ${fill.y}%, ${colors})`;
}
