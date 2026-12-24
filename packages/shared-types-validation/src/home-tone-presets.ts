export const solutionColors = {
  teal: "#6ebbb9",
  purple: "#7c3aed",
  blue: "#0284c8",
  rose: "#7b1c2d",
  green: "#15803d"
};

export const logoColors = {
  purple: "#71509c",
  teal: "#309d99",
  blue: "#237aa8",
  rose: "#a14765",
  green: "#3b8c68",
  amber: "#b87821",
  cyan: "#1887a0",
  navy: "#425a83",
  coral: "#bf604e",
  violet: "#8456b4"
};

export const publicSolutionTabTones = Object.keys(solutionColors) as Array<
  keyof typeof solutionColors
>;
export const publicLogoTones = Object.keys(logoColors) as Array<keyof typeof logoColors>;

export const capabilityColors = { ...logoColors, orange: "#e18336", lavender: "#9c83cd" };

/** The six existing Expanding Cards presets, separate from About capabilities. */
export const featureHighlightColors = {
  teal: "#6ebbb9",
  purple: "#8e5be4",
  orange: "#ea8c40",
  green: "#46bc81",
  pink: "#dc74aa",
  lavender: "#9472bc"
};
export const featureHighlightTones = Object.keys(featureHighlightColors) as Array<
  keyof typeof featureHighlightColors
>;
