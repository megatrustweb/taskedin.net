// A stack can span several viewports. Only replay an item after it has left
// the bottom edge, so reversing a scroll cannot fade out visible content.
export function observeHomeItems(
  container: HTMLElement,
  selector: string,
  stateKey: "pricingReveal" | "showcaseReveal"
) {
  if (
    typeof IntersectionObserver === "undefined" ||
    !container.closest('[data-motion-replay="true"]') ||
    container.closest('[data-admin-preview="true"], [data-admin-preview-static-motion="true"]')
  )
    return;

  const items = container.querySelectorAll<HTMLElement>(selector);
  const section = stateKey === "showcaseReveal" ? container.closest(".home-section") : null;
  const entranceRatio = 0.04;
  const badge = stateKey === "pricingReveal" ? 28 : 0;
  const observer = new IntersectionObserver(
    (entries) => {
      const root = entries[0]?.rootBounds;
      const viewportHeight = root ? root.height - badge : window.innerHeight;
      for (const entry of entries) {
        const item = entry.target as HTMLElement;
        const { top, height } = entry.boundingClientRect;
        if (item === section) {
          // A jump can carry the QR from above to below the viewport without
          // ever intersecting it. Reset the stack only when entirely below.
          if (!entry.isIntersecting && top >= viewportHeight) {
            items.forEach((element) => {
              element.dataset[stateKey] = "waiting";
            });
          }
          continue;
        }
        const previous = item.dataset[stateKey];
        if (!entry.isIntersecting) {
          // content-visibility:auto reports an empty rect for distant sections.
          item.dataset[stateKey] = !height || top >= viewportHeight ? "waiting" : "visible";
        } else if (previous === "entering") {
          continue;
        } else if (
          previous !== "waiting" ||
          top < viewportHeight / 3 ||
          height * entranceRatio >= viewportHeight ||
          item.matches(":focus-within")
        ) {
          // Skip restored positions, direct jumps and items taller than the threshold allows.
          item.dataset[stateKey] = "visible";
        } else if (entry.intersectionRatio >= entranceRatio) {
          item.dataset[stateKey] = "entering";
        }
      }
    },
    // Only pricing cards have a badge above the observed box.
    {
      rootMargin: badge ? `0px 0px ${badge}px` : "0px",
      threshold: [0, entranceRatio]
    }
  );

  function showItem(event: Event) {
    const item =
      event.target instanceof Element ? event.target.closest<HTMLElement>(selector) : null;
    if (item && (event.type === "focusin" || event.target === item)) {
      item.dataset[stateKey] = "visible";
    }
  }
  items.forEach((item) => observer.observe(item));
  if (section) observer.observe(section);
  container.addEventListener("focusin", showItem);
  container.addEventListener("animationend", showItem);
  return () => {
    observer.disconnect();
    container.removeEventListener("focusin", showItem);
    container.removeEventListener("animationend", showItem);
    items.forEach((item) => delete item.dataset[stateKey]);
  };
}
