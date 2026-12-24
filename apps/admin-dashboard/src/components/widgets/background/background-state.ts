import {
  deviceHeroDecorations,
  sectionColorPresets,
  scrollMaskDecoration,
  splitGlowDecoration,
  type SectionBackground,
  type SectionDecoration,
  type SectionDecorationKind,
  type SectionFill,
  type SectionGradientStop
} from "@taskedin/shared-types-validation/section-background";
import type { SectionEditorValue } from "../../../features/page-builder/section-editors/types";

export type Gradient = Exclude<SectionFill, { type: "solid" }>;

export function withBackground(
  value: SectionEditorValue,
  { fill, decorations }: SectionBackground
): SectionEditorValue {
  const config = { ...value.config };
  if (!fill && !decorations) delete config.sectionBackground;
  else
    config.sectionBackground = {
      version: 1,
      ...(fill ? { fill } : {}),
      ...(decorations ? { decorations } : {})
    };
  return { ...value, config };
}

export function parseHex(value: string) {
  const raw = value.trim().replace(/^#/u, "");
  return /^[0-9a-f]{6}$/iu.test(raw) ? "#" + raw.toLowerCase() : null;
}

export function chooseFill(type: SectionFill["type"], current?: SectionFill): SectionFill {
  if (current?.type === type) return current;
  const primary = sectionColorPresets[0]!;
  const secondary = sectionColorPresets[1]!;
  const first = current?.type === "solid" ? current.color : (current?.stops[0]?.color ?? primary);
  if (type === "solid") return { type, color: first };
  const stops =
    current && current.type !== "solid"
      ? current.stops
      : [
          { color: first, position: 0 },
          {
            color: first.toLowerCase() === secondary.toLowerCase() ? primary : secondary,
            position: 100
          }
        ];
  return type === "linear" ? { type, angle: 135, stops } : { type, x: 50, y: 50, stops };
}

function blendHex(a: string, b: string, weight: number) {
  const channel = (hex: string, index: number) => parseInt(hex.slice(index, index + 2), 16);
  return (
    "#" +
    [1, 3, 5]
      .map((index) =>
        Math.round(channel(a, index) * (1 - weight) + channel(b, index) * weight)
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
  );
}

// Prefer the widest space between stops. A gradient with all stops at adjacent
// positions still has usable space before the first or after the last stop.
export function addStop(stops: SectionGradientStop[]) {
  if (stops.length < 2 || stops.length >= 5) return null;
  let gap = 1;
  let index = 0;
  for (let i = 1; i < stops.length; i++) {
    const width = stops[i]!.position - stops[i - 1]!.position;
    if (width > gap) {
      index = i;
      gap = width;
    }
  }
  const next = stops.slice();
  if (index === 0) {
    const atStart = stops[0]!.position > 0;
    index = atStart ? 0 : stops.length;
    next.splice(index, 0, {
      color: stops[atStart ? 0 : index - 1]!.color,
      position: atStart ? 0 : 100
    });
  } else {
    const before = stops[index - 1]!;
    const after = stops[index]!;
    const distance = Math.round(gap / 2);
    next.splice(index, 0, {
      color: blendHex(before.color, after.color, distance / gap),
      position: before.position + distance
    });
  }
  return { index, stops: next };
}

export const layerLimit = 4;

export function toggleDecoration(
  layers: SectionDecoration[],
  kind: SectionDecorationKind,
  original: SectionDecoration[] = []
): SectionDecoration[] {
  if (layers.some((layer) => layer.kind === kind))
    return layers.filter((layer) => layer.kind !== kind);
  if (layers.length >= layerLimit) return layers;
  const defaults = original.some((item) => item.kind === kind)
    ? original
    : kind === "leftOrb" || kind === "rightOrb" || kind === "floatingShapes"
      ? deviceHeroDecorations()
      : kind === "splitGlow"
        ? [splitGlowDecoration()]
        : kind === "scrollMask"
          ? [scrollMaskDecoration()]
          : [];
  const position = defaults.findIndex((item) => item.kind === kind);
  const preset = defaults[position];
  if (preset) {
    // Preserve a custom stack's ordering. A default stack with missing layers
    // can recover the original slot without moving any existing layer.
    const slots = layers.map((layer) => defaults.findIndex((item) => item.kind === layer.kind));
    const custom = slots.some((slot, index) => slot < 0 || (index > 0 && slot < slots[index - 1]!));
    const index = custom ? -1 : slots.findIndex((slot) => slot > position);
    if (index >= 0) return [...layers.slice(0, index), preset, ...layers.slice(index)];
    return [...layers, preset];
  }
  const subtle = ["grid", "gridDots", "sineGrid", "rings", "mesh"].includes(kind);
  return [
    ...layers,
    {
      kind,
      color: sectionColorPresets[layers.length % 2]!,
      scale: 100,
      opacity: subtle ? 16 : kind === "soft" ? 10 : 30,
      animated: [
        "sineGrid",
        "magneticGlow",
        "gravity",
        "antigravity",
        "stars",
        "floatingShapes",
        "fallingRays"
      ].includes(kind)
    }
  ];
}

export function moveLayer(layers: SectionDecoration[], index: number, step: 1 | -1) {
  const destination = index + step;
  if (!layers[index] || !layers[destination]) return layers;
  const moved = layers.slice();
  moved.splice(destination, 0, ...moved.splice(index, 1));
  return moved;
}
