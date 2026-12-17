export type HeroSineGridDensity = {
  horizontal: number;
  vertical: number;
};

export const HERO_SINE_GRID_STROKE = {
  colorHex: "#F7F3FE",
  opacity: 1,
  renderColor: "#F7F3FE",
  widthPx: 1.5
} as const;

export const HERO_SINE_GRID_CYCLE_MS = 6400;
export const HERO_SINE_GRID_MAX_AMPLITUDE_PX = 9;
const HERO_SINE_GRID_PEAK_GLOW_START = 0.35;
const HERO_SINE_GRID_BORDER_GLOW = {
  leadingColor: [204, 251, 241],
  peakColor: [216, 204, 254],
  trailingColor: [221, 214, 254]
} as const;

export type HeroSineGridRgb = readonly [number, number, number];

export type HeroSineGridPalette = {
  leadingColor: HeroSineGridRgb;
  peakColor: HeroSineGridRgb;
  strokeColor: string;
  trailingColor: HeroSineGridRgb;
};

export const HERO_SINE_GRID_LIGHT_PALETTE: HeroSineGridPalette = {
  leadingColor: HERO_SINE_GRID_BORDER_GLOW.leadingColor,
  peakColor: HERO_SINE_GRID_BORDER_GLOW.peakColor,
  strokeColor: HERO_SINE_GRID_STROKE.renderColor,
  trailingColor: HERO_SINE_GRID_BORDER_GLOW.trailingColor
};

export type HeroSineGridLayout = HeroSineGridDensity & {
  cellHeight: number;
  cellWidth: number;
};

function preferredHeroGridCellSize(width: number) {
  if (width < 600) return 78;
  if (width < 840) return 100;
  if (width < 1200) return 104;
  return 100;
}

export function heroSineGridPeakGlowScale(width: number) {
  if (width < 600) return 0.58;
  if (width < 840) return 0.72;
  if (width < 1200) return 0.86;
  return 1;
}

export function heroSineGridLayout(width: number, height: number, scale = 1): HeroSineGridLayout {
  const safeWidth = Number.isFinite(width) && width > 0 ? width : 1440;
  const safeHeight = Number.isFinite(height) && height > 0 ? height : 885;
  const preferredCellSize = preferredHeroGridCellSize(safeWidth) * scale;
  const rows = Math.max(5, Math.round(safeHeight / preferredCellSize));
  const cellHeight = safeHeight / rows;
  const columns = Math.max(4, Math.round(safeWidth / cellHeight));
  return {
    cellHeight,
    cellWidth: safeWidth / columns,
    horizontal: rows - 1,
    vertical: columns - 1
  };
}

export function heroSineGridDensity(width: number, height: number): HeroSineGridDensity {
  const { horizontal, vertical } = heroSineGridLayout(width, height);
  return { horizontal, vertical };
}

export function heroHalfWavePolarity(cellIndex: number, morph: number) {
  return (cellIndex % 2 === 0 ? 1 : -1) * morph;
}

export function heroSineGridPeakGlowIntensity(signedMorph: number) {
  const peakMagnitude = Math.abs(signedMorph);
  const progress = Math.min(
    1,
    Math.max(
      0,
      (peakMagnitude - HERO_SINE_GRID_PEAK_GLOW_START) / (1 - HERO_SINE_GRID_PEAK_GLOW_START)
    )
  );
  return progress * progress * (3 - 2 * progress);
}

function roundGlowMetric(value: number) {
  return Math.round(value * 1000) / 1000;
}

export function heroSineGridBorderGlowEnvelope(distanceFromApex: number, opacity: number) {
  const distance = Math.min(1, Math.abs(distanceFromApex));
  const smoothDistance = distance * distance * (3 - 2 * distance);
  return roundGlowMetric(Math.max(0, opacity) * (1 - smoothDistance));
}

export function heroSineGridPeakLineVisual(signedMorph: number, width: number) {
  const intensity = heroSineGridPeakGlowIntensity(signedMorph);
  if (intensity <= 0) {
    return {
      lineWidthPx: HERO_SINE_GRID_STROKE.widthPx,
      opacity: 0,
      shadowBlurPx: 0,
      trailProgressRadius: 0
    };
  }

  const responsiveScale = heroSineGridPeakGlowScale(width);

  return {
    lineWidthPx: HERO_SINE_GRID_STROKE.widthPx,
    opacity: roundGlowMetric(intensity * (0.65 + responsiveScale * 0.35)),
    shadowBlurPx: 0,
    trailProgressRadius: roundGlowMetric(0.17 + responsiveScale * 0.08)
  };
}

export function heroGridWaveMorph(
  timeMs: number,
  lineIndex: number,
  axis: "horizontal" | "vertical"
) {
  const axisPhase = axis === "vertical" ? 0.42 : 0;
  const linePhase = lineIndex * 0.18;
  return Math.cos((timeMs / HERO_SINE_GRID_CYCLE_MS) * Math.PI * 2 + linePhase + axisPhase);
}

function traceGridHalfWaves(
  context: CanvasRenderingContext2D,
  axis: "horizontal" | "vertical",
  base: number,
  length: number,
  amplitude: number,
  cellSpan: number,
  morph: number
) {
  const cells = Math.ceil(length / cellSpan);
  context.beginPath();
  context.moveTo(axis === "horizontal" ? 0 : base, axis === "horizontal" ? base : 0);
  for (let cellIndex = 0; cellIndex < cells; cellIndex += 1) {
    const start = cellIndex * cellSpan;
    const end = Math.min(length, start + cellSpan);
    const midpoint = start + (end - start) / 2;
    const controlOffset = amplitude * heroHalfWavePolarity(cellIndex, morph) * 2;
    if (axis === "horizontal") {
      context.quadraticCurveTo(midpoint, base + controlOffset, end, base);
    } else {
      context.quadraticCurveTo(base + controlOffset, midpoint, base, end);
    }
  }
  context.stroke();
}

// The glow follows the central segment of the same quadratic as its grid line.
// At t=0.5, the base curve is at half the control offset. Mirroring the
// segment endpoint about that apex gives the exact subcurve control point.
export function heroSineGridPeakCurve(start: number, end: number, offset: number, radius: number) {
  const middle = (start + end) / 2;
  const span = (end - start) * radius;
  const edge = 2 * (0.5 - radius) * (0.5 + radius) * offset;
  return { start: middle - span, end: middle + span, middle, edge, control: offset - edge };
}

function rgba([red, green, blue]: readonly number[], alpha: number) {
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

export function heroSineGridPeakGlowColor(
  opacity: number,
  palette: HeroSineGridPalette = HERO_SINE_GRID_LIGHT_PALETTE
) {
  return rgba(palette.peakColor, opacity);
}

function drawGridPeakLineGlow(
  context: CanvasRenderingContext2D,
  axis: "horizontal" | "vertical",
  base: number,
  length: number,
  amplitude: number,
  cellSpan: number,
  morph: number,
  viewportWidth: number,
  palette: HeroSineGridPalette
) {
  const visual = heroSineGridPeakLineVisual(morph, viewportWidth);
  if (visual.opacity <= 0) return;

  const cells = Math.ceil(length / cellSpan);
  const horizontal = axis === "horizontal";
  const flankAlpha = heroSineGridBorderGlowEnvelope(0.5, visual.opacity);
  const leading = rgba(palette.leadingColor, 0);
  const leadingFlank = rgba(palette.leadingColor, flankAlpha * 0.72);
  const crest = heroSineGridPeakGlowColor(visual.opacity, palette);
  const trailingFlank = rgba(palette.trailingColor, flankAlpha * 0.9);
  const trailing = rgba(palette.trailingColor, 0);
  context.lineWidth = visual.lineWidthPx;
  context.shadowBlur = visual.shadowBlurPx;

  for (let i = 0; i < cells; i++) {
    const start = i * cellSpan;
    const peak = heroSineGridPeakCurve(
      start,
      Math.min(length, start + cellSpan),
      amplitude * heroHalfWavePolarity(i, morph) * 2,
      visual.trailProgressRadius
    );
    const edge = base + peak.edge;
    const control = base + peak.control;
    const gradient = horizontal
      ? context.createLinearGradient(peak.start, edge, peak.end, edge)
      : context.createLinearGradient(edge, peak.start, edge, peak.end);
    gradient.addColorStop(0, leading);
    gradient.addColorStop(0.25, leadingFlank);
    gradient.addColorStop(0.5, crest);
    gradient.addColorStop(0.75, trailingFlank);
    gradient.addColorStop(1, trailing);
    context.beginPath();
    if (horizontal) {
      context.moveTo(peak.start, edge);
      context.quadraticCurveTo(peak.middle, control, peak.end, edge);
    } else {
      context.moveTo(edge, peak.start);
      context.quadraticCurveTo(control, peak.middle, edge, peak.end);
    }
    context.strokeStyle = gradient;
    context.stroke();
  }
}

export type HeroSineGridRenderOptions = {
  scale: number;
  deviceScale: number;
  height: number;
  palette: HeroSineGridPalette;
  width: number;
};

export function drawHeroSineGrid(
  canvas: HTMLCanvasElement,
  timeMs: number,
  { deviceScale, height, palette, width, scale }: HeroSineGridRenderOptions
) {
  if (width < 1 || height < 1) return false;

  const context = canvas.getContext("2d");
  if (!context) return false;

  const renderWidth = Math.max(1, Math.round(width * deviceScale));
  const renderHeight = Math.max(1, Math.round(height * deviceScale));
  if (canvas.width !== renderWidth || canvas.height !== renderHeight) {
    canvas.width = renderWidth;
    canvas.height = renderHeight;
  }

  context.setTransform(deviceScale, 0, 0, deviceScale, 0, 0);
  context.clearRect(0, 0, width, height);

  const layout = heroSineGridLayout(width, height, scale);
  const horizontalLines = String(layout.horizontal);
  const verticalLines = String(layout.vertical);
  if (canvas.dataset.heroSineGridHorizontal !== horizontalLines) {
    canvas.dataset.heroSineGridHorizontal = horizontalLines;
  }
  if (canvas.dataset.heroSineGridVertical !== verticalLines) {
    canvas.dataset.heroSineGridVertical = verticalLines;
  }
  const horizontalGap = layout.cellHeight;
  const verticalGap = layout.cellWidth;
  const horizontalAmplitude = Math.min(HERO_SINE_GRID_MAX_AMPLITUDE_PX, horizontalGap * 0.11);
  const verticalAmplitude = Math.min(HERO_SINE_GRID_MAX_AMPLITUDE_PX, verticalGap * 0.1);
  context.lineCap = "round";
  context.lineJoin = "round";
  context.lineWidth = HERO_SINE_GRID_STROKE.widthPx;
  context.globalAlpha = 1;
  context.strokeStyle = palette.strokeColor;

  for (let index = 0; index < layout.horizontal; index += 1) {
    traceGridHalfWaves(
      context,
      "horizontal",
      horizontalGap * (index + 1),
      width,
      horizontalAmplitude,
      verticalGap,
      heroGridWaveMorph(timeMs, index, "horizontal")
    );
  }

  for (let index = 0; index < layout.vertical; index += 1) {
    traceGridHalfWaves(
      context,
      "vertical",
      verticalGap * (index + 1),
      height,
      verticalAmplitude,
      horizontalGap,
      heroGridWaveMorph(timeMs, index, "vertical")
    );
  }

  for (let index = 0; index < layout.horizontal; index += 1) {
    drawGridPeakLineGlow(
      context,
      "horizontal",
      horizontalGap * (index + 1),
      width,
      horizontalAmplitude,
      verticalGap,
      heroGridWaveMorph(timeMs, index, "horizontal"),
      width,
      palette
    );
  }

  for (let index = 0; index < layout.vertical; index += 1) {
    drawGridPeakLineGlow(
      context,
      "vertical",
      verticalGap * (index + 1),
      height,
      verticalAmplitude,
      horizontalGap,
      heroGridWaveMorph(timeMs, index, "vertical"),
      width,
      palette
    );
  }

  context.globalAlpha = 1;
  return true;
}
