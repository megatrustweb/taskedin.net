export type PageScrollProfile = "off" | "subtle" | "standard" | "expressive";
export type PageScrollMode = "enhanced" | "native";
export type PageScrollPace = "default" | "magnetic" | "quick" | "wheel";
export type WheelInputKind = "mouse" | "native";

export const magneticScrollPhasesMs = {
  closingSlow: 350,
  fast: 300,
  openingSlow: 350
} as const;
export const magneticScrollDurationMs =
  magneticScrollPhasesMs.openingSlow +
  magneticScrollPhasesMs.fast +
  magneticScrollPhasesMs.closingSlow;

const pageScrollProfiles: readonly PageScrollProfile[] = [
  "off",
  "subtle",
  "standard",
  "expressive"
];

export function normalizePageScrollProfile(value: unknown): PageScrollProfile {
  return typeof value === "string" && pageScrollProfiles.includes(value as PageScrollProfile)
    ? (value as PageScrollProfile)
    : "off";
}

export function resolveSamePageHash(href: string, currentHref: string): string | null {
  try {
    const current = new URL(currentHref);
    const destination = new URL(href, current);
    return destination.origin === current.origin &&
      destination.pathname === current.pathname &&
      destination.search === current.search &&
      destination.hash.length > 1
      ? destination.hash
      : null;
  } catch {
    return null;
  }
}

type WheelInput = {
  ctrlKey: boolean;
  deltaMode: number;
  deltaX: number;
  deltaY: number;
  metaKey: boolean;
  shiftKey: boolean;
  timeStamp?: number;
  wheelDeltaY?: number;
};

type ImmediateWheelInputKind = WheelInputKind | "ambiguous-pixel";

const pixelGestureIdleMs = 180;
const stablePixelDeltaTolerance = 1;
const stablePixelEventsRequired = 3;

export function resolvePageScrollMode(input: {
  documentVisible: boolean;
  finePointer: boolean;
  prefersReducedMotion: boolean;
  profile: PageScrollProfile;
}): PageScrollMode {
  return input.documentVisible &&
    input.finePointer &&
    !input.prefersReducedMotion &&
    input.profile !== "off"
    ? "enhanced"
    : "native";
}

function immediateWheelInputKind(input: WheelInput): ImmediateWheelInputKind {
  if (
    input.ctrlKey ||
    input.metaKey ||
    input.shiftKey ||
    !Number.isFinite(input.deltaY) ||
    input.deltaY === 0 ||
    Math.abs(input.deltaX) > Math.abs(input.deltaY)
  ) {
    return "native";
  }

  if (input.deltaMode === 1 || input.deltaMode === 2) return "mouse";
  if (input.deltaMode !== 0) return "native";

  const legacyDelta = input.wheelDeltaY;
  if (
    typeof legacyDelta === "number" &&
    Number.isFinite(legacyDelta) &&
    Math.abs(legacyDelta) >= 120 &&
    Math.abs(Math.abs(legacyDelta) % 120) < 0.01 &&
    Math.sign(legacyDelta) === -Math.sign(input.deltaY)
  ) {
    return "mouse";
  }

  return "ambiguous-pixel";
}

export function classifyWheelInput(input: WheelInput): WheelInputKind {
  const kind = immediateWheelInputKind(input);
  return kind === "ambiguous-pixel" ? "native" : kind;
}

export class WheelInputClassifier {
  private candidate:
    | { absoluteDelta: number; count: number; direction: number; lastTime: number }
    | undefined;
  private mouseUntil = 0;
  private precisionUntil = 0;

  classify(input: WheelInput): WheelInputKind {
    const immediate = immediateWheelInputKind(input);
    if (immediate !== "ambiguous-pixel") {
      this.candidate = undefined;
      return immediate;
    }

    const now = Number.isFinite(input.timeStamp) ? Math.max(0, input.timeStamp ?? 0) : 0;
    const absoluteDelta = Math.abs(input.deltaY);
    const precisionEvidence =
      absoluteDelta < 40 ||
      !Number.isInteger(input.deltaY) ||
      Math.abs(input.deltaX) > stablePixelDeltaTolerance;

    if (precisionEvidence) {
      this.candidate = undefined;
      this.mouseUntil = 0;
      this.precisionUntil = now + pixelGestureIdleMs;
      return "native";
    }

    if (this.precisionUntil > 0 && now <= this.precisionUntil) {
      this.precisionUntil = now + pixelGestureIdleMs;
      return "native";
    }

    if (this.mouseUntil > 0 && now <= this.mouseUntil) {
      this.mouseUntil = now + pixelGestureIdleMs;
      return "mouse";
    }

    const direction = Math.sign(input.deltaY);
    const candidate = this.candidate;
    const continuesCandidate =
      candidate !== undefined &&
      now - candidate.lastTime <= pixelGestureIdleMs &&
      candidate.direction === direction &&
      Math.abs(candidate.absoluteDelta - absoluteDelta) <= stablePixelDeltaTolerance;
    this.candidate = continuesCandidate
      ? {
          absoluteDelta,
          count: candidate.count + 1,
          direction,
          lastTime: now
        }
      : { absoluteDelta, count: 1, direction, lastTime: now };

    if (this.candidate.count < stablePixelEventsRequired) return "native";
    this.candidate = undefined;
    this.mouseUntil = now + pixelGestureIdleMs;
    return "mouse";
  }

  reset() {
    this.candidate = undefined;
    this.mouseUntil = 0;
    this.precisionUntil = 0;
  }
}

export function normalizeWheelDelta(input: {
  deltaMode: number;
  deltaY: number;
  viewportHeight: number;
}) {
  const wheelDistanceGain = 4 / 3;
  const viewportHeight = Number.isFinite(input.viewportHeight)
    ? Math.max(1, input.viewportHeight)
    : 1;
  const unit = input.deltaMode === 1 ? 40 : input.deltaMode === 2 ? viewportHeight * 0.8 : 1;
  const normalized = Number.isFinite(input.deltaY) ? input.deltaY * unit * wheelDistanceGain : 0;
  return Math.min(320, Math.max(-320, normalized));
}

export function nextScrollTarget(input: {
  active: boolean;
  currentY: number;
  deltaY: number;
  maxY: number;
  targetY: number;
}) {
  const currentY = Number.isFinite(input.currentY) ? input.currentY : 0;
  const maxY = Number.isFinite(input.maxY) ? Math.max(0, input.maxY) : 0;
  const deltaY = Number.isFinite(input.deltaY) ? input.deltaY : 0;
  const targetY = Number.isFinite(input.targetY) ? input.targetY : currentY;
  const remainingDirection = Math.sign(targetY - currentY);
  const incomingDirection = Math.sign(deltaY);
  const reversesDirection =
    input.active &&
    remainingDirection !== 0 &&
    incomingDirection !== 0 &&
    remainingDirection !== incomingDirection;
  const base = input.active && !reversesDirection ? targetY : currentY;
  return Math.min(maxY, Math.max(0, base + deltaY));
}

export function magneticScrollProgress(elapsedMs: number) {
  const elapsed = Number.isFinite(elapsedMs)
    ? Math.min(magneticScrollDurationMs, Math.max(0, elapsedMs))
    : 0;
  if (elapsed === 0) return 0;
  if (elapsed === magneticScrollDurationMs) return 1;

  // The distance shares keep velocity continuous at both phase boundaries:
  // 2 * (7 / 26) / 350 === (12 / 26) / 300.
  const openingDistance = 7 / 26;
  const fastDistance = 12 / 26;
  const closingStart = openingDistance + fastDistance;
  if (elapsed <= magneticScrollPhasesMs.openingSlow) {
    const progress = elapsed / magneticScrollPhasesMs.openingSlow;
    return openingDistance * progress * progress;
  }

  const fastEnd = magneticScrollPhasesMs.openingSlow + magneticScrollPhasesMs.fast;
  if (elapsed <= fastEnd) {
    const progress = (elapsed - magneticScrollPhasesMs.openingSlow) / magneticScrollPhasesMs.fast;
    return openingDistance + fastDistance * progress;
  }

  const progress = (elapsed - fastEnd) / magneticScrollPhasesMs.closingSlow;
  const easedProgress = 1 - (1 - progress) * (1 - progress);
  return closingStart + openingDistance * easedProgress;
}

export function dampedScrollStep(input: {
  elapsedMs: number;
  pace?: PageScrollPace;
  positionY: number;
  profile: Exclude<PageScrollProfile, "off">;
  targetY: number;
  velocityY: number;
}) {
  const settleDistance = 1.25;
  const settleVelocity = 50;
  const positionY = Number.isFinite(input.positionY) ? input.positionY : 0;
  const targetY = Number.isFinite(input.targetY) ? input.targetY : positionY;
  const velocityY = Number.isFinite(input.velocityY) ? input.velocityY : 0;
  const distance = targetY - positionY;
  if (
    Math.abs(distance) <= 0.5 ||
    (Math.abs(distance) <= settleDistance && Math.abs(velocityY) <= settleVelocity)
  ) {
    return { positionY: targetY, settled: true, velocityY: 0 };
  }

  const elapsedSeconds = Number.isFinite(input.elapsedMs)
    ? Math.min(0.064, Math.max(0, input.elapsedMs / 1_000))
    : 0;
  if (elapsedSeconds === 0) return { positionY, settled: false, velocityY };

  const baseFrequency = input.profile === "subtle" ? 32 : input.profile === "expressive" ? 22 : 27;
  const frequency =
    input.pace === "quick"
      ? baseFrequency * 1.3
      : input.pace === "wheel"
        ? baseFrequency * (2 / 3)
        : baseFrequency;
  const displacement = positionY - targetY;
  const springCoefficient = velocityY + frequency * displacement;
  const decay = Math.exp(-frequency * elapsedSeconds);
  const nextDisplacement = (displacement + springCoefficient * elapsedSeconds) * decay;
  const nextVelocity = (velocityY - frequency * springCoefficient * elapsedSeconds) * decay;
  const nextPosition = targetY + nextDisplacement;
  const crossedTarget =
    Math.sign(targetY - positionY) !== 0 &&
    Math.sign(targetY - positionY) !== Math.sign(targetY - nextPosition);

  if (
    crossedTarget ||
    (Math.abs(targetY - nextPosition) <= settleDistance && Math.abs(nextVelocity) <= settleVelocity)
  ) {
    return { positionY: targetY, settled: true, velocityY: 0 };
  }
  return { positionY: nextPosition, settled: false, velocityY: nextVelocity };
}

export function nestedScrollerConsumesDelta(input: {
  clientHeight: number;
  deltaY: number;
  scrollHeight: number;
  scrollTop: number;
}) {
  if (input.deltaY === 0) return false;
  const maxScrollTop = Math.max(0, input.scrollHeight - input.clientHeight);
  if (maxScrollTop <= 1) return false;
  return input.deltaY > 0 ? input.scrollTop < maxScrollTop - 1 : input.scrollTop > 1;
}
