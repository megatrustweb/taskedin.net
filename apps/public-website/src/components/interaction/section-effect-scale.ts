// Native controllers also render outside the configurable layer stack.
export function sectionEffectScale(styles: Pick<CSSStyleDeclaration, "getPropertyValue">) {
  const value = Number.parseFloat(styles.getPropertyValue("--layer-size"));
  return Number.isFinite(value) && value >= 0.25 && value <= 2 ? value : 1;
}
