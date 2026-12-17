// The initial markup and the optional canvas runtimes use the same densities.
export type StellarDensityTier = "base" | "extraLarge" | "large";

export const GRAVITY_STAR_COUNTS = {
  base: 75,
  extraLarge: 135,
  large: 105
} as const satisfies Record<StellarDensityTier, number>;
export const GRAVITY_STAR_COUNT = GRAVITY_STAR_COUNTS.base;

export function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function stellarDensityTier(viewportWidth: number): StellarDensityTier {
  if (viewportWidth >= 1600) return "extraLarge";
  if (viewportWidth >= 1200) return "large";
  return "base";
}

export type AntigravityDensityTier = "compact" | "medium" | "expanded" | "large" | "extraLarge";

export const ANTIGRAVITY_PARTICLE_COUNTS = {
  compact: 180,
  medium: 240,
  expanded: 300,
  large: 380,
  extraLarge: 460
} as const satisfies Record<AntigravityDensityTier, number>;
