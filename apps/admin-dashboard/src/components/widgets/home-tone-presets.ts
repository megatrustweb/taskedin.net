export { logoColors, solutionColors } from "@taskedin/shared-types-validation/section-background";

export function toneColor(colors: Record<string, string>, value: string): string {
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  return (Object.hasOwn(colors, value) && colors[value]) || Object.values(colors)[0]!;
}

// Preserve named presets in existing documents and store a custom color only when needed.
export function colorTone<T extends Record<string, string>>(colors: T, hex: string) {
  const color = hex.toLowerCase();
  const keys = Object.keys(colors) as Array<keyof T & string>;
  return keys.find((key) => colors[key] === color) ?? (color as `#${string}`);
}
