// Offsets are measured from the inline start of the selected label. Both
// sides use the same arc; the renderer mirrors the horizontal axis for RTL.
const selected = { x: 0, y: 0, angle: 0, scale: 1, opacity: 1 };
const adjacent = { x: 28, y: 112, angle: 8, scale: 0.975, opacity: 0.78 };
const rim = { x: 138, y: 264, angle: 16, scale: 0.86, opacity: 0.46 };
const beyondRim = { x: 228, y: 340, angle: 22, scale: 0.8, opacity: 0 };
const arc = [selected, adjacent, { x: 68, y: 188, angle: 12, scale: 0.925, opacity: 0.6 }, rim];
const outerStep = 76;

export function featureWheelPose(index: number, activeIndex: number) {
  const distance = index - activeIndex;
  const turn = Math.abs(distance);
  const slot = arc[turn];
  const pose = slot ?? beyondRim;
  return {
    blurPx: Math.min(10, turn * 2),
    opacity: slot?.opacity ?? 0,
    rotateDeg: Math.sign(distance) * pose.angle,
    orbitDeg: Math.sign(distance) * Math.min(turn, arc.length) * 20,
    scale: pose.scale,
    visible: !!slot,
    xPx: pose.x ? -pose.x : 0,
    yPx: Math.sign(distance) * (pose.y + Math.max(0, turn - arc.length) * outerStep)
  };
}

type LabelBox = Readonly<{ height: number; width: number }>;

function radians(angle: number) {
  return (angle * Math.PI) / 180;
}

function labelStep(previous: LabelBox, current: LabelBox, turn: number) {
  if (turn === 1) {
    // Preserve the selected label's existing breathing room and underline.
    const projection = Math.max(previous.width, current.width) * Math.sin(radians(adjacent.angle));
    return Math.max(
      adjacent.y,
      Math.ceil((previous.height + current.height) / 2 + projection + 20)
    );
  }
  if (turn >= arc.length) return outerStep;

  // Test separation perpendicular to the nearer label. Only the difference
  // in tilt matters here. Using the full tilt again adds a large false gap.
  const inner = arc[turn - 1] ?? adjacent;
  const outer = arc[turn] ?? rim;
  const tilt = radians(inner.angle);
  const delta = radians(outer.angle - inner.angle);
  const fromInner = (previous.height * inner.scale) / 2;
  const fromOuter =
    outer.scale * ((current.height / 2) * Math.cos(delta) + current.width * Math.sin(delta));
  const alongArc = (outer.x - inner.x) * Math.sin(tilt);
  const clearance = (fromInner + fromOuter + alongArc + 12) / Math.cos(tilt);
  return Math.max(outerStep, Math.ceil(clearance));
}

export function featureWheelOffsets(labels: readonly LabelBox[], selectedIndex: number) {
  const offsets = labels.map(() => 0);
  for (const step of [-1, 1]) {
    let distance = 0;
    for (let index = selectedIndex + step; index >= 0 && index < labels.length; index += step) {
      const previous = labels[index - step];
      const current = labels[index];
      if (!previous || !current) break;
      distance += labelStep(previous, current, Math.abs(index - selectedIndex));
      offsets[index] = step * distance;
    }
  }
  return offsets;
}

// The inline start is the rotation origin. Move it by the projected height
// of the label so tilting outwards preserves the same vertical text bounds.
export function featureWheelOrigin(
  offset: number,
  width: number,
  index: number,
  selectedIndex: number
) {
  const pose = featureWheelPose(index, selectedIndex);
  return offset - width * pose.scale * Math.sin(radians(pose.rotateDeg));
}

export function observeFeatureWheelLabels(wheel: HTMLElement | null, selected: number) {
  if (!wheel || typeof ResizeObserver === "undefined") return;
  const buttons = Array.from(wheel.querySelectorAll<HTMLElement>("[data-feature-wheel-index]"));
  const labels = buttons.map((button) => button.lastElementChild);
  const observer = new ResizeObserver(() => {
    const sizes = labels.map((label) => ({
      height: label?.clientHeight ?? 0,
      width: label?.clientWidth ?? 0
    }));
    if (!sizes[selected]?.height) return;
    const offsets = featureWheelOffsets(sizes, selected);
    buttons.forEach((button, index) => {
      const origin = featureWheelOrigin(
        offsets[index] ?? 0,
        sizes[index]?.width ?? 0,
        index,
        selected
      );
      button.style.setProperty("--wheel-label-y", `${origin}px`);
    });
  });
  labels.forEach((label) => {
    if (label) observer.observe(label);
  });
  return () => observer.disconnect();
}
