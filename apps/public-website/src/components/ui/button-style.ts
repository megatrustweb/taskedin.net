import type { BlockButtonStyle } from "@taskedin/shared-types-validation/button-styles";

export function withButtonStyle(className: string, style?: BlockButtonStyle) {
  return style ? `${className} block-button block-button--${style}` : className;
}
