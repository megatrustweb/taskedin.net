/** Hover and focus work in CSS. Enhance edge placement, touch focus and Escape. */
export function bindPlanModuleHints(grid: HTMLElement) {
  const events = new AbortController();
  const options = { signal: events.signal };
  const header = document.querySelector(".shell-header");
  const trigger = ".home-pricing__module > :is(button, a)";
  let active: HTMLElement | undefined;
  function dismiss() {
    active?.setAttribute("data-dismissed", "");
    active = undefined;
  }

  // Delegate to the stable wrapper, including cards arriving in a later
  // stream chunk. Crossing a child SVG path must not reopen a dismissed tip.
  function position(event: Event) {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLElement>(trigger);
    if (!button || !grid.contains(button)) return;
    if (
      event.type === "pointerover" &&
      event instanceof MouseEvent &&
      event.relatedTarget instanceof Node &&
      button.contains(event.relatedTarget)
    )
      return;
    if (event.type === "click" && document.activeElement !== button) {
      button.focus({ preventScroll: true });
      if (active === button) return;
    }
    const tip = button.nextElementSibling as HTMLElement;
    const strip = button.closest<HTMLElement>(".home-pricing__modules");
    if (!strip || !tip) return;
    if (active !== button) dismiss();
    active = button;
    button.removeAttribute("data-dismissed");
    const { left, width, top, bottom } = button.getBoundingClientRect();
    const bounds = strip.getBoundingClientRect();
    const center = left + width / 2;
    const inset = tip.offsetWidth / 2;
    const shift = Math.max(
      bounds.left + inset - center,
      Math.min(0, bounds.right - inset - center)
    );
    // Keep the row above reachable and allow for the sticky site header.
    const space = tip.offsetHeight + 12;
    const lowerRow = Boolean(button.parentElement?.offsetTop);
    const ceiling = Math.max(0, header?.getBoundingClientRect().bottom ?? 0);
    tip.style.setProperty("--tip-shift", `${shift}px`);
    tip.toggleAttribute(
      "data-below",
      top < space + ceiling || (lowerRow && bottom + space < innerHeight)
    );
  }
  grid.addEventListener("pointerover", position, options);
  grid.addEventListener("focusin", position, options);
  grid.addEventListener("click", position, options);
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") dismiss();
    },
    options
  );
  return () => events.abort();
}
