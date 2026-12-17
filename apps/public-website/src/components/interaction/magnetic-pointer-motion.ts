export type MagneticPointerPoint = {
  x: number;
  y: number;
};

export type MagneticPointerState = MagneticPointerPoint & {
  velocityX: number;
  velocityY: number;
};

const springStrength = 84;
const springDamping = 17;
const maximumFrameSeconds = 1 / 30;
const restingDistance = 0.08;
const restingVelocity = 0.08;

function restsAtTarget(state: MagneticPointerState, target: MagneticPointerPoint) {
  return (
    Math.abs(target.x - state.x) <= restingDistance &&
    Math.abs(target.y - state.y) <= restingDistance &&
    Math.abs(state.velocityX) <= restingVelocity &&
    Math.abs(state.velocityY) <= restingVelocity
  );
}

export function advanceMagneticPointer(
  state: MagneticPointerState,
  target: MagneticPointerPoint,
  elapsedMs: number
) {
  const frameSeconds = Math.min(
    maximumFrameSeconds,
    Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs / 1_000 : 0)
  );
  if (frameSeconds === 0) return state;

  const accelerationX = (target.x - state.x) * springStrength - state.velocityX * springDamping;
  const accelerationY = (target.y - state.y) * springStrength - state.velocityY * springDamping;
  const velocityX = state.velocityX + accelerationX * frameSeconds;
  const velocityY = state.velocityY + accelerationY * frameSeconds;
  const nextState = {
    velocityX,
    velocityY,
    x: state.x + velocityX * frameSeconds,
    y: state.y + velocityY * frameSeconds
  };

  return restsAtTarget(nextState, target)
    ? { velocityX: 0, velocityY: 0, x: target.x, y: target.y }
    : nextState;
}

export function magneticPointerHasSettled(
  state: MagneticPointerState,
  target: MagneticPointerPoint
) {
  return restsAtTarget(state, target);
}
