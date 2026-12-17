import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { GRAVITY_STAR_COUNT, GRAVITY_STAR_COUNTS, stellarDensityTier } from "./particle-settings";
import {
  createGravityStars,
  gravityStarCount,
  stepGravityStar,
  type GravityStar
} from "./stellar-gravity";
import {
  createStarShadowField,
  STAR_FIELD_TRAVEL,
  STAR_LAYERS,
  starLayersForWidth,
  StellarBackground,
  stepSpringAxis
} from "./stellar-background.client";

describe("Taskedin stellar backgrounds", () => {
  it("server-renders an inert Gravity Stars canvas before enhancement", () => {
    const markup = renderToStaticMarkup(<StellarBackground intensity={42} variant="gravity" />);

    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain('data-stellar-background="gravity"');
    expect(markup).toContain('data-stellar-state="static"');
    expect(markup).toContain(`data-stellar-count="${GRAVITY_STAR_COUNT}"`);
    expect(markup).toContain('data-stellar-density="base"');
    expect(markup).toContain('data-stellar-pointer="idle"');
    expect(markup).toContain("<canvas");
    expect(markup).not.toContain("data-stellar-layer");
  });

  it("server-renders the three Stars depth layers and their loop duplicates", () => {
    const markup = renderToStaticMarkup(<StellarBackground intensity={42} variant="stars" />);

    expect(markup).toContain('data-stellar-background="stars"');
    expect(markup).toContain('data-stellar-state="static"');
    expect(markup.match(/data-stellar-layer=/g)).toHaveLength(3);
    expect(markup.match(/data-stellar-field=/g)).toHaveLength(6);
    expect(markup).toContain('data-stellar-count="1600"');
    expect(markup).toContain(`inset-block-start:${STAR_FIELD_TRAVEL}px`);
    expect(markup).not.toContain("<canvas");
  });

  it("uses the reference density and depth timings", () => {
    expect(GRAVITY_STAR_COUNT).toBe(75);
    expect(STAR_LAYERS.map(({ count, duration, size }) => ({ count, duration, size }))).toEqual([
      { count: 1000, duration: 50, size: 1 },
      { count: 400, duration: 100, size: 2 },
      { count: 200, duration: 150, size: 3 }
    ]);
  });

  it("increases stellar density at the large and extra-large Material windows", () => {
    expect(stellarDensityTier(1199)).toBe("base");
    expect(stellarDensityTier(1200)).toBe("large");
    expect(stellarDensityTier(1599)).toBe("large");
    expect(stellarDensityTier(1600)).toBe("extraLarge");
    expect([gravityStarCount(1024), gravityStarCount(1440), gravityStarCount(1728)]).toEqual([
      GRAVITY_STAR_COUNTS.base,
      GRAVITY_STAR_COUNTS.large,
      GRAVITY_STAR_COUNTS.extraLarge
    ]);
    expect(starLayersForWidth(1024).map((layer) => layer.count)).toEqual([1000, 400, 200]);
    expect(starLayersForWidth(1440).map((layer) => layer.count)).toEqual([1350, 540, 270]);
    expect(starLayersForWidth(1728).map((layer) => layer.count)).toEqual([1650, 660, 330]);
  });

  it("creates deterministic Gravity Stars within the render surface", () => {
    const first = createGravityStars(1240, 720);
    const second = createGravityStars(1240, 720);

    expect(first).toEqual(second);
    expect(first).toHaveLength(GRAVITY_STAR_COUNTS.large);
    expect(first.every((star) => star.x >= 0 && star.x <= 1240)).toBe(true);
    expect(first.every((star) => star.y >= 0 && star.y <= 720)).toBe(true);
    expect(first.every((star) => star.size >= 1 && star.size <= 3)).toBe(true);
  });

  it("creates deterministic 4000px star-shadow fields", () => {
    const field = createStarShadowField(1000, STAR_LAYERS[0].seed);

    expect(field).toBe(createStarShadowField(1000, STAR_LAYERS[0].seed));
    expect(field.split(", ")).toHaveLength(1000);
    expect(field).toContain("currentColor");
  });

  it("attracts and brightens Gravity Stars inside the pointer field", () => {
    const star: GravityStar = {
      baseOpacity: 0.75,
      glowMultiplier: 1,
      mass: 0.75,
      opacity: 0.75,
      size: 2,
      vx: 0,
      vy: 0,
      x: 40,
      y: 50
    };

    stepGravityStar(star, { active: true, x: 80, y: 50 }, 200, 120);

    expect(star.vx).toBeGreaterThan(0);
    expect(star.opacity).toBeGreaterThan(0.75);
    expect(star.glowMultiplier).toBeGreaterThan(1);
  });

  it("settles footer parallax toward its target with the reference spring", () => {
    let axis = { position: 1, velocity: 0 };
    for (let frame = 0; frame < 240; frame += 1) {
      axis = stepSpringAxis(axis, 20, 1 / 60);
    }

    expect(axis.position).toBeCloseTo(20, 2);
    expect(Math.abs(axis.velocity)).toBeLessThan(0.01);
  });
});
