import type { PointerEvent as ReactPointerEvent } from "react";

export function followPlanPointer(event: ReactPointerEvent<HTMLElement>) {
  updatePointer(event, event.currentTarget, event.currentTarget);
}

// The wrapper is interactive while the Home billing island still shows server markup.
// Keep the initial pointer variables on the hydrated parent until the card is ready.
export function followHomePlanPointer(event: PointerEvent) {
  if (!(event.target instanceof Element && event.currentTarget instanceof HTMLElement)) return;
  const card = event.target.closest<HTMLElement>(".home-pricing__card");
  if (card) updatePointer(event, card, card.dataset.pricingReveal ? card : event.currentTarget);
}

// Read the card once for both the illustration and the Explore Features edge effect.
function updatePointer(
  event: Pick<PointerEvent, "pointerType" | "clientX" | "clientY">,
  card: HTMLElement,
  target: HTMLElement
) {
  if (event.pointerType !== "mouse" || !card.closest('[data-motion-enhanced="true"]')) return;
  if (card.querySelector("dialog[open]")) return;
  const { left, top, width, height } = card.getBoundingClientRect();
  const x = event.clientX - left;
  const y = event.clientY - top;
  const { style } = target;
  style.setProperty("--plan-offset", `${(x / width - 0.5) * 16}px ${(y / height - 0.5) * 12}px`);
  style.setProperty("--plan-point", `${x}px ${y}px`);
  // CSS clamps opacity to [0, 1]. Keep the feature wheel's 156px falloff without loading its chunk.
  style.setProperty("--plan-glow", String(1 - Math.min(x, y, width - x, height - y) / 156));
}
