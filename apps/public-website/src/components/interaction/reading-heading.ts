type HeadingPosition = {
  id: string;
  getBoundingClientRect: () => { top: number };
  matches?: (selector: string) => boolean;
};

// Track the last heading above the reading line, including the offset reserved
// for the sticky header. Closely spaced headings may share the same viewport.
export function readingHeading(
  elements: readonly HeadingPosition[],
  height: number,
  hash: string,
  atEnd: boolean
) {
  const line = Math.max(165, Math.min(230, height * 0.23));
  // Near the end of a short article two links can reach the same scroll offset.
  // Honor the chosen heading while it remains in the reading area.
  // Before hydration a native link can still be the document's :target even
  // after router history initialization has replaced the URL's fragment.
  const selected = elements.find((element) =>
    hash ? "#" + element.id === hash : element.matches?.(":target")
  );
  if (selected) {
    const top = selected.getBoundingClientRect().top;
    // Native touch navigation adds the root scroll padding (88px) to the
    // article anchor margin (128px). The smooth scroller uses the margin alone.
    // The last scroll event can precede the end of the 15px article-enter
    // translation. Allow for that displacement and fractional scroll rounding.
    const anchorLine = Math.max(line, 88 + 128 + 15 + 1);
    if (top >= 0 && top <= (atEnd ? height : anchorLine)) return selected.id;
  }
  if (atEnd) return elements.at(-1)?.id;
  let low = 0,
    high = elements.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (elements[mid].getBoundingClientRect().top <= line) low = mid + 1;
    else high = mid;
  }
  return elements[Math.max(0, low - 1)]?.id;
}

export function trackReadingHeading(elements: HTMLElement[], activate: (id: string) => void) {
  let timer: number | undefined;
  let current: string | undefined;
  function update() {
    timer = undefined;
    const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    const next = readingHeading(elements, window.innerHeight, window.location.hash, atEnd);
    if (next && next !== current) activate(next);
    current = next;
  }
  function schedule() {
    if (timer === undefined) timer = window.setTimeout(update, 60);
  }
  function afterReveal(event: AnimationEvent) {
    if (event.target instanceof HTMLElement && "#" + event.target.id === window.location.hash) {
      schedule();
    }
  }
  schedule();
  window.addEventListener("animationend", afterReveal);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("hashchange", schedule);
  window.addEventListener("resize", schedule);
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener("animationend", afterReveal);
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("hashchange", schedule);
    window.removeEventListener("resize", schedule);
  };
}
