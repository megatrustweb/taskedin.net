import {
  dampedScrollStep,
  magneticScrollProgress,
  nextScrollTarget,
  type PageScrollPace,
  type PageScrollProfile
} from "./smooth-scroll-policy";

export type PageScrollAnimationEnvironment = {
  cancelFrame: (frameId: number) => void;
  maxY: () => number;
  now: () => number;
  readY: () => number;
  requestFrame: (callback: FrameRequestCallback) => number;
  writeY: (nextY: number) => void;
};

type EnabledPageScrollProfile = Exclude<PageScrollProfile, "off">;
export type PageScrollAnimationOutcome = "cancelled" | "settled";

export class PageScrollAnimator {
  private completion: ((outcome: PageScrollAnimationOutcome) => void) | undefined;
  private frameId: number | null = null;
  private lastFrameTime: number | null = null;
  private magneticStartTime: number | null = null;
  private magneticStartY = 0;
  private maximumY = 0;
  private pace: PageScrollPace = "default";
  private positionY = 0;
  private profile: EnabledPageScrollProfile = "standard";
  private requestedY = 0;
  private velocityY = 0;

  constructor(private readonly environment: PageScrollAnimationEnvironment) {
    this.positionY = environment.readY();
    this.requestedY = this.positionY;
  }

  get active() {
    return this.frameId !== null;
  }

  get targetY() {
    return this.requestedY;
  }

  cancel() {
    if (this.frameId !== null) this.environment.cancelFrame(this.frameId);
    this.frameId = null;
    this.lastFrameTime = null;
    this.magneticStartTime = null;
    this.positionY = this.environment.readY();
    this.requestedY = this.positionY;
    this.velocityY = 0;
    this.finish("cancelled");
  }

  scrollBy(deltaY: number, profile: EnabledPageScrollProfile) {
    this.finish("cancelled");
    const currentY = this.environment.readY();
    this.maximumY = this.environment.maxY();
    const active = this.active;
    const remainingDirection = Math.sign(this.requestedY - this.positionY);
    const incomingDirection = Math.sign(deltaY);
    const reversesDirection =
      active &&
      remainingDirection !== 0 &&
      incomingDirection !== 0 &&
      remainingDirection !== incomingDirection;
    if (!active || reversesDirection || Math.abs(currentY - this.positionY) > 2) {
      this.positionY = currentY;
      this.velocityY = 0;
    }
    this.requestedY = nextScrollTarget({
      active,
      currentY: this.positionY,
      deltaY,
      maxY: this.maximumY,
      targetY: this.requestedY
    });
    this.magneticStartTime = null;
    this.pace = "wheel";
    this.profile = profile;
    this.startIfNeeded();
  }

  scrollTo(
    targetY: number,
    profile: EnabledPageScrollProfile,
    onFinished?: (outcome: PageScrollAnimationOutcome) => void,
    pace: PageScrollPace = "default"
  ) {
    this.finish("cancelled");
    this.maximumY = this.environment.maxY();
    if (!this.active) {
      this.positionY = this.environment.readY();
      this.velocityY = 0;
    }
    this.requestedY = Math.min(this.maximumY, Math.max(0, Number.isFinite(targetY) ? targetY : 0));
    if (
      Math.sign(this.velocityY) !== 0 &&
      Math.sign(this.velocityY) !== Math.sign(this.requestedY - this.positionY)
    ) {
      this.velocityY = 0;
    }
    this.pace = pace;
    this.magneticStartTime = pace === "magnetic" ? this.environment.now() : null;
    this.magneticStartY = this.positionY;
    this.profile = profile;
    this.completion = onFinished;
    this.startIfNeeded();
  }

  private readonly animate = (timestamp: number) => {
    this.frameId = null;
    this.requestedY = Math.min(this.maximumY, Math.max(0, this.requestedY));
    this.positionY = Math.min(this.maximumY, Math.max(0, this.positionY));
    if (this.pace === "magnetic") {
      const elapsedMs = Math.max(0, timestamp - (this.magneticStartTime ?? timestamp));
      const progress = magneticScrollProgress(elapsedMs);
      this.positionY = this.magneticStartY + (this.requestedY - this.magneticStartY) * progress;
      this.velocityY = 0;

      if (progress >= 1) {
        this.positionY = this.requestedY;
        this.lastFrameTime = null;
        this.magneticStartTime = null;
        this.environment.writeY(this.requestedY);
        this.finish("settled");
        return;
      }

      this.environment.writeY(this.positionY);
      this.schedule();
      return;
    }
    const elapsedMs =
      this.lastFrameTime === null ? 16 : Math.min(64, Math.max(1, timestamp - this.lastFrameTime));
    this.lastFrameTime = timestamp;
    const next = dampedScrollStep({
      elapsedMs,
      pace: this.pace,
      positionY: this.positionY,
      profile: this.profile,
      targetY: this.requestedY,
      velocityY: this.velocityY
    });
    this.positionY = next.positionY;
    this.velocityY = next.velocityY;
    this.environment.writeY(this.positionY);

    if (next.settled) {
      this.lastFrameTime = null;
      this.finish("settled");
      return;
    }

    this.schedule();
  };

  private schedule() {
    if (this.frameId !== null) return;
    this.frameId = this.environment.requestFrame(this.animate);
  }

  private startIfNeeded() {
    if (Math.abs(this.requestedY - this.positionY) <= 0.5) {
      if (this.frameId !== null) this.environment.cancelFrame(this.frameId);
      this.frameId = null;
      this.lastFrameTime = null;
      this.magneticStartTime = null;
      this.positionY = this.requestedY;
      this.velocityY = 0;
      this.environment.writeY(this.requestedY);
      this.finish("settled");
      return;
    }
    this.schedule();
  }

  private finish(outcome: PageScrollAnimationOutcome) {
    const completion = this.completion;
    this.completion = undefined;
    completion?.(outcome);
  }
}
