import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { HeroDecorations, heroDecorations, heroDecorationStyle } from "./hero-decorations.client";
import {
  HERO_SINE_GRID_CYCLE_MS,
  HERO_SINE_GRID_MAX_AMPLITUDE_PX,
  HERO_SINE_GRID_STROKE,
  heroSineGridBorderGlowEnvelope,
  heroGridWaveMorph,
  heroHalfWavePolarity,
  heroSineGridDensity,
  heroSineGridLayout,
  heroSineGridPalette,
  heroSineGridPeakCurve,
  heroSineGridPeakGlowColor,
  heroSineGridPeakLineVisual,
  heroSineGridPeakGlowIntensity,
  heroSineGridPeakGlowScale,
  heroSineGridState,
  shouldInitializeHeroSineGrid
} from "./hero-sine-grid.client";
import * as heroSineGridModule from "./hero-sine-grid.client";

describe("Hero decorations", () => {
  it("traces the exact central glow segment of rising and falling grid lines", () => {
    for (const offset of [-18, 12]) {
      for (const radius of [0.216, 0.25]) {
        const curve = heroSineGridPeakCurve(80, 160, offset, radius);
        expect(curve.start).toBeCloseTo(120 - 80 * radius);
        expect(curve.end).toBeCloseTo(120 + 80 * radius);
        expect(curve.middle).toBe(120);
        for (const t of [0, 0.25, 0.5, 0.75, 1]) {
          const progress = 0.5 - radius + t * radius * 2;
          const y =
            (1 - t) ** 2 * curve.edge + 2 * (1 - t) * t * curve.control + t ** 2 * curve.edge;
          expect(y).toBeCloseTo(2 * progress * (1 - progress) * offset, 8);
        }
      }
    }
  });

  it("starts the canvas as soon as the visible Hero motion policy is ready", () => {
    expect(heroSineGridState(false, "running")).toBe("disabled");
    expect(heroSineGridState(true, "running")).toBe("running");
    expect(heroSineGridState(true, "paused")).toBe("paused");
    expect(shouldInitializeHeroSineGrid("disabled")).toBe(false);
    expect(shouldInitializeHeroSineGrid("paused")).toBe(true);
    expect(shouldInitializeHeroSineGrid("running")).toBe(true);
  });

  it("balances sixteen circles and rounded squares with independent motion depths", () => {
    expect(heroDecorations).toHaveLength(16);
    expect(heroDecorations.filter(({ kind }) => kind === "circle")).toHaveLength(8);
    expect(heroDecorations.filter(({ kind }) => kind === "rounded-square")).toHaveLength(8);
    expect(heroDecorations.some(({ dissonanceDepth }) => dissonanceDepth < 0)).toBe(true);
    expect(heroDecorations.some(({ dissonanceDepth }) => dissonanceDepth > 0)).toBe(true);
    expect(Math.min(...heroDecorations.map(({ durationMs }) => durationMs))).toBe(9400);
    expect(Math.max(...heroDecorations.map(({ durationMs }) => durationMs))).toBe(11800);
    expect(
      Math.max(
        ...heroDecorations.flatMap(({ floatFromXPx, floatFromPx, floatToXPx, floatToPx }) => [
          Math.abs(floatFromXPx),
          Math.abs(floatFromPx),
          Math.abs(floatToXPx),
          Math.abs(floatToPx)
        ])
      )
    ).toBe(44);
    expect(heroDecorationStyle(heroDecorations[0]!, 1)).toMatchObject({
      "--hero-shape-color": "rgb(167 139 250 / 22%)",
      "--hero-shape-delay": "-800ms",
      "--hero-shape-duration": "9600ms",
      "--hero-shape-inline-safe": "54px",
      "--hero-shape-size": "54px",
      "--hero-shape-x": "4.5833%",
      "--hero-shape-x-from": "-32px",
      "--hero-shape-x-to": "38px",
      "--hero-shape-y-from": "-28px",
      "--hero-shape-y-to": "36px",
      "--hero-shape-r-from": "0deg",
      "--hero-shape-r-to": "0deg"
    });
    expect(heroDecorationStyle(heroDecorations[0]!, 0.5)).toMatchObject({
      "--hero-shape-inline-safe": "35px",
      "--hero-shape-x-from": "-16px",
      "--hero-shape-x-to": "19px",
      "--hero-shape-y-from": "-14px",
      "--hero-shape-y-to": "18px"
    });
  });

  it("calculates larger near-square responsive cells without making wide screens sparse", () => {
    const cases = [
      { density: { horizontal: 8, vertical: 4 }, height: 718, width: 390 },
      { density: { horizontal: 6, vertical: 6 }, height: 717, width: 720 },
      { density: { horizontal: 7, vertical: 9 }, height: 858, width: 1024 },
      { density: { horizontal: 8, vertical: 14 }, height: 861, width: 1440 },
      { density: { horizontal: 8, vertical: 13 }, height: 905, width: 1440 },
      { density: { horizontal: 8, vertical: 16 }, height: 905, width: 1680 }
    ];
    for (const { density, height, width } of cases) {
      const layout = heroSineGridLayout(width, height);
      expect(heroSineGridDensity(width, height)).toEqual(density);
      expect(Math.abs(layout.cellWidth - layout.cellHeight) / layout.cellHeight).toBeLessThan(0.05);
    }
    expect(heroSineGridDensity(1440, 905).vertical).toBeGreaterThan(11);
  });

  it("styles centered half-waves from the approved grid border data and inverts them", () => {
    expect(HERO_SINE_GRID_STROKE).toEqual({
      colorHex: "#F7F3FE",
      opacity: 1,
      renderColor: "#F7F3FE",
      widthPx: 1.5
    });
    expect(HERO_SINE_GRID_MAX_AMPLITUDE_PX).toBe(9);
    expect(heroHalfWavePolarity(1, 0.75)).toBe(-heroHalfWavePolarity(0, 0.75));
    for (const axis of ["horizontal", "vertical"] as const) {
      const crest = heroGridWaveMorph(0, 2, axis);
      const trough = heroGridWaveMorph(HERO_SINE_GRID_CYCLE_MS / 2, 2, axis);
      expect(trough).toBeCloseTo(-crest, 8);
    }
  });

  it("reveals equal glow at upper and lower peaks and none at the center crossing", () => {
    expect(heroSineGridPeakGlowIntensity(-1)).toBe(1);
    expect(heroSineGridPeakGlowIntensity(-0.675)).toBeCloseTo(0.5, 8);
    expect(heroSineGridPeakGlowIntensity(-0.35)).toBe(0);
    expect(heroSineGridPeakGlowIntensity(0)).toBe(0);
    expect(heroSineGridPeakGlowIntensity(0.35)).toBe(0);
    expect(heroSineGridPeakGlowIntensity(0.675)).toBeCloseTo(0.5, 8);
    expect(heroSineGridPeakGlowIntensity(1)).toBe(1);
  });

  it("tapers decorative crest glow across smaller Material windows", () => {
    expect(heroSineGridPeakGlowScale(390)).toBe(0.58);
    expect(heroSineGridPeakGlowScale(720)).toBe(0.72);
    expect(heroSineGridPeakGlowScale(1024)).toBe(0.86);
    expect(heroSineGridPeakGlowScale(1440)).toBe(1);
  });

  it("keeps the crest glow inside the wave stroke at every responsive scale", () => {
    expect(heroSineGridPeakLineVisual(0, 1440)).toEqual({
      lineWidthPx: 1.5,
      opacity: 0,
      shadowBlurPx: 0,
      trailProgressRadius: 0
    });
    expect(heroSineGridPeakLineVisual(-1, 1440)).toEqual({
      lineWidthPx: 1.5,
      opacity: 1,
      shadowBlurPx: 0,
      trailProgressRadius: 0.25
    });
    expect(heroSineGridPeakLineVisual(0.675, 1440)).toEqual({
      lineWidthPx: 1.5,
      opacity: 0.5,
      shadowBlurPx: 0,
      trailProgressRadius: 0.25
    });
    expect(heroSineGridPeakLineVisual(1, 1440)).toEqual({
      lineWidthPx: 1.5,
      opacity: 1,
      shadowBlurPx: 0,
      trailProgressRadius: 0.25
    });
    expect(heroSineGridPeakLineVisual(1, 390)).toEqual({
      lineWidthPx: 1.5,
      opacity: 0.853,
      shadowBlurPx: 0,
      trailProgressRadius: 0.216
    });
  });

  it("focuses the Border Glow envelope on the crest and fades both curved tails", () => {
    expect(heroSineGridBorderGlowEnvelope(-1, 0.8)).toBe(0);
    expect(heroSineGridBorderGlowEnvelope(-0.5, 0.8)).toBe(0.4);
    expect(heroSineGridBorderGlowEnvelope(0, 0.8)).toBe(0.8);
    expect(heroSineGridBorderGlowEnvelope(0.5, 0.8)).toBe(0.4);
    expect(heroSineGridBorderGlowEnvelope(1, 0.8)).toBe(0);
  });

  it("renders the crest apex with the approved softer inline lavender", () => {
    expect(heroSineGridPeakGlowColor(1)).toBe("rgba(216, 204, 254, 1)");
    expect(heroSineGridPeakGlowColor(0.5)).toBe("rgba(216, 204, 254, 0.5)");
  });

  it("resolves the canvas palette from inherited Home theme roles", () => {
    const values = new Map([
      ["--home-sine-grid-stroke", "rgb(72 64 105 / 0.72)"],
      ["--home-sine-grid-glow-leading", "#6EBBB9"],
      ["--home-sine-grid-glow-peak", "rgb(155, 135, 245)"],
      ["--home-sine-grid-glow-trailing", "#8a73ec"]
    ]);
    const palette = heroSineGridPalette({
      getPropertyValue: (name) => values.get(name) ?? ""
    });

    expect(palette).toEqual({
      leadingColor: [110, 187, 185],
      peakColor: [155, 135, 245],
      strokeColor: "rgb(72 64 105 / 0.72)",
      trailingColor: [138, 115, 236]
    });
    expect(heroSineGridPeakGlowColor(0.5, palette)).toBe("rgba(155, 135, 245, 0.5)");
  });

  it("keeps the approved Light palette when theme roles are absent or malformed", () => {
    expect(heroSineGridPalette()).toEqual({
      leadingColor: [204, 251, 241],
      peakColor: [216, 204, 254],
      strokeColor: "#F7F3FE",
      trailingColor: [221, 214, 254]
    });
    expect(
      heroSineGridPalette({
        getPropertyValue: (name) =>
          name === "--home-sine-grid-glow-leading" ? "not-a-color" : "   "
      })
    ).toEqual({
      leadingColor: [204, 251, 241],
      peakColor: [216, 204, 254],
      strokeColor: "#F7F3FE",
      trailingColor: [221, 214, 254]
    });
  });

  it("refreshes paused grids for explicit and OS appearance changes and removes both listeners", () => {
    const subscribe = (heroSineGridModule as Record<string, unknown>)
      .subscribeToHeroSineGridAppearance;
    expect(typeof subscribe).toBe("function");
    if (typeof subscribe !== "function") return;

    let mutationCallback: (() => void) | undefined;
    let systemCallback: (() => void) | undefined;
    const observe = vi.fn();
    const disconnect = vi.fn();
    const removeEventListener = vi.fn();
    const refreshPalette = vi.fn();
    const root = {};
    const systemScheme = {
      addEventListener: vi.fn((_event: string, callback: () => void) => {
        systemCallback = callback;
      }),
      removeEventListener
    };

    const cleanup = (
      subscribe as (options: {
        createMutationObserver: (callback: () => void) => {
          disconnect: () => void;
          observe: (target: object, options: object) => void;
        };
        refreshPalette: () => void;
        root: object;
        systemScheme: typeof systemScheme;
      }) => () => void
    )({
      createMutationObserver: (callback) => {
        mutationCallback = callback;
        return { disconnect, observe };
      },
      refreshPalette,
      root,
      systemScheme
    });

    expect(observe).toHaveBeenCalledWith(root, {
      attributeFilter: ["data-public-color-scheme"],
      attributes: true
    });
    expect(systemScheme.addEventListener).toHaveBeenCalledWith("change", expect.any(Function));

    mutationCallback?.();
    systemCallback?.();
    expect(refreshPalette).toHaveBeenCalledTimes(2);

    cleanup();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(removeEventListener).toHaveBeenCalledWith("change", systemCallback);
  });

  it("renders the grid and every shape decoratively in a disabled SSR snapshot", () => {
    const markup = renderToStaticMarkup(<HeroDecorations intensity={100} sectionMotion="reveal" />);

    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain('data-hero-decoration-state="disabled"');
    expect(markup).toContain('class="home-hero__sine-grid"');
    expect(markup).toContain('data-hero-sine-grid-cell-wave="half"');
    expect(markup).toContain('data-hero-sine-grid-horizontal="8"');
    expect(markup).toContain('data-hero-sine-grid-vertical="14"');
    expect(markup.match(/data-hero-decoration-id=/g)).toHaveLength(16);
    expect(markup.match(/data-hero-shape-kind="circle"/g)).toHaveLength(8);
    expect(markup.match(/data-hero-shape-kind="rounded-square"/g)).toHaveLength(8);
    expect(markup.match(/class="home-hero__shape-body"/g)).toHaveLength(16);
  });
});
