function setVariable(element: HTMLElement, name: string, value: string) {
  if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value);
}

/** Keep the original, potentially multi-line heading above the live billing toggle.
 * CSS sticky handles scrolling. Re-measure only when the type or shell changes size. */
export function bindPlanDock(element: HTMLElement) {
  const root = element.closest<HTMLElement>(".home-pricing");
  if (!root || typeof ResizeObserver === "undefined" || typeof matchMedia === "undefined") return;

  const compact = matchMedia("(width < 600px)");
  const section = root.closest<HTMLElement>(".home-section") ?? root;
  const title = root.querySelector<HTMLElement>(".cms-section-heading > :is(h1,h2,h3,h4,h5,h6)");
  const header = root.closest(".site-shell")?.querySelector<HTMLElement>(".shell-header");
  const banner = header?.querySelector<HTMLElement>("[data-marketing-banner]");
  const eyebrow = title?.previousElementSibling;
  let beforeTitle = 0;
  let frame = 0;
  let active = false;
  let disposed = false;
  let visible = typeof IntersectionObserver === "undefined";
  function paintHalo() {
    frame = 0;
    if (!active || !visible || !title || !root || root.dataset.planDock !== "title") return;
    const travel =
      title.getBoundingClientRect().top - root.getBoundingClientRect().top - beforeTitle;
    const alpha = Math.min(1, Math.max(0, travel / 48)).toFixed(2);
    setVariable(title, "--plan-halo", alpha);
  }
  const schedule = () => {
    if (active && visible && !frame && compact.matches) frame = requestAnimationFrame(paintHalo);
  };
  const visibility = visible
    ? null
    : new IntersectionObserver((entries) => {
        if (!active) return;
        visible = Boolean(entries.at(-1)?.isIntersecting);
        schedule();
      });
  const measure = () => {
    if (!active || !compact.matches) return;
    const headingHeight = title?.offsetHeight ?? 0;
    // Large text and zoom must still leave room to read and use the plan.
    const showTitle = headingHeight > 0 && headingHeight <= window.innerHeight * 0.3;
    const mode = showTitle ? "title" : "billing";
    const navHeight = (header?.offsetHeight ?? 0) - (banner?.offsetHeight ?? 0);
    let inkWidth = "100%";
    if (title && showTitle) {
      // The balanced heading box can be wider than either line of text.
      // Measure the widest line only on resize, never during scrolling.
      const range = document.createRange();
      range.selectNodeContents(title);
      const widest = Math.max(0, ...Array.from(range.getClientRects(), (rect) => rect.width));
      if (widest) inkWidth = `${Math.ceil(widest) + 32}px`;
    }
    beforeTitle = eyebrow
      ? eyebrow.getBoundingClientRect().bottom -
        root.getBoundingClientRect().top +
        (parseFloat(getComputedStyle(eyebrow).marginBlockEnd) || 0)
      : 0;
    // Changing the dock mode reflows the heading. Finish all geometry reads
    // first and let ResizeObserver pick up any new wrapping on its next pass.
    if (root.dataset.planDock !== mode) root.dataset.planDock = mode;
    if (title && showTitle) setVariable(title, "--plan-ink-width", inkWidth);
    setVariable(root, "--plan-title-height", `${showTitle ? headingHeight : 0}px`);
    setVariable(root, "--plan-nav-height", `${navHeight}px`);
    schedule();
  };
  const observer = new ResizeObserver(measure);
  const pause = () => {
    if (!active) return;
    active = false;
    visible = !visibility;
    observer.disconnect();
    visibility?.disconnect();
    cancelAnimationFrame(frame);
    frame = 0;
    window.removeEventListener("scroll", schedule);
    title?.removeEventListener("transitionend", schedule);
    window.removeEventListener("resize", measure);
  };
  const resume = () => {
    if (disposed || active || !compact.matches) return;
    active = true;
    if (title) observer.observe(title);
    if (eyebrow) observer.observe(eyebrow);
    visibility?.observe(root);
    window.addEventListener("scroll", schedule, { passive: true });
    title?.addEventListener("transitionend", schedule);
    if (header) observer.observe(header);
    if (banner) observer.observe(banner);
    window.addEventListener("resize", measure, { passive: true });
    measure();
  };
  // The outer section can be observed without forcing layout of its skipped
  // content. Match the billing island's lead distance and keep sticky geometry
  // in place when leaving the area so the scroll position stays stable.
  const approach = visibility
    ? new IntersectionObserver((entries) => (entries.at(-1)?.isIntersecting ? resume() : pause()), {
        rootMargin: "640px 0px"
      })
    : null;
  const onTarget = () => {
    if (section.matches(":target, :focus-within") || section.querySelector(":target")) resume();
  };
  const clear = () => {
    approach?.disconnect();
    section.removeEventListener("focusin", resume);
    window.removeEventListener("hashchange", onTarget);
    pause();
    if (!root.dataset.planDock) return;
    title?.style.removeProperty("--plan-halo");
    title?.style.removeProperty("--plan-ink-width");
    delete root.dataset.planDock;
    root.style.removeProperty("--plan-title-height");
    root.style.removeProperty("--plan-nav-height");
  };
  const sync = () => {
    if (!compact.matches) return clear();
    if (!approach) return resume();
    approach.observe(section);
    section.addEventListener("focusin", resume);
    window.addEventListener("hashchange", onTarget);
    onTarget();
  };
  sync();
  compact.addEventListener("change", sync);
  return () => {
    disposed = true;
    compact.removeEventListener("change", sync);
    clear();
  };
}
