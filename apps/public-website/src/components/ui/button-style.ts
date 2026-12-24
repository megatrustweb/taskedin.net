import type { BlockButtonStyle } from "@taskedin/shared-types-validation/button-styles";

export function withButtonStyle(className: string, style?: BlockButtonStyle) {
  return style ? `${className} block-button block-button--${style}` : className;
}

const directionalStyles = new Set<BlockButtonStyle>([
  "slideArrow",
  "orbitArrow",
  "articleLink",
  "accentLink",
  "wheelAction"
]);

/** Some authored labels already include a trailing arrow. Keep the stored
 * label and analytics intact and let the preset supply the directional mark. */
export function buttonLabel(label: string, style?: BlockButtonStyle) {
  if (!style || !directionalStyles.has(style)) return label;
  return label.replace(/\s*[←→↗↖]\s*$/u, "").trim() || label;
}
