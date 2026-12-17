export function resolveDashboardTooltipLeft(
  pointRatio: number,
  canvasWidth: number,
  tooltipWidth: number
): number {
  const point = Math.max(0, Math.min(1, pointRatio)) * canvasWidth;
  return Math.max(0, Math.min(point - tooltipWidth / 2, canvasWidth - tooltipWidth));
}
