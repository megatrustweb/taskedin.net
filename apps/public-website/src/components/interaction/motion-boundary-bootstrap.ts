export function prepareStagedHero(
  element: Pick<HTMLElement, "dataset">,
  bootstrapState: string | undefined
) {
  if (
    bootstrapState !== "enabled" &&
    bootstrapState !== "ready" &&
    element.dataset.motionState === "hero-prepared"
  ) {
    element.dataset.motionState = "visible";
  }
  return element.dataset.motionState === "hero-prepared";
}

export function markMotionControllerReady(root: Pick<HTMLElement, "dataset">) {
  if (root.dataset.motionBootstrap === "enabled") root.dataset.motionBootstrap = "ready";
  root.dataset.motionControllerReady = "true";
}
