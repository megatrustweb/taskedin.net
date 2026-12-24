export type ApproachScope = "home" | "public";

const navigationEvent = "taskedin:public-query-navigation";

// A same-page transition can keep the existing footer while rendering new
// results. Let its pending hydration finish without waiting for a scroll.
export function resumePublicIslandsForNavigation() {
  window.dispatchEvent(new Event(navigationEvent));
}

export function canWaitForApproach(scope: ApproachScope = "home") {
  return (
    typeof IntersectionObserver !== "undefined" &&
    !window.location.hash &&
    !document.querySelector('[data-admin-preview="true"]') &&
    !!document.querySelector(
      scope === "public"
        ? ".site-main"
        : ".site-main > .home-section--hero--homeHeroV2:first-of-type"
    )
  );
}

// A single import powers every instance. Watch section shells rather than
// measuring children inside content-visibility:auto subtrees during startup.
export function createApproachGate(
  marker: string,
  preload: () => Promise<void>,
  approachMargin?: () => string,
  scope?: ApproachScope
) {
  let release: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  let state: "waiting" | "loading" | "failed" | "ready" = "waiting";
  function activate() {
    if (state === "loading" || state === "ready") return;
    state = "loading";
    void preload().then(
      () => {
        state = "ready";
        release();
      },
      () => {
        // Keep React suspended on the usable server markup. Another attempt
        // requires a new deliberate action or connectivity change.
        state = "failed";
      }
    );
  }
  function observe() {
    if (state === "ready") return;
    const targets = document.querySelectorAll(marker);
    const events = ["wheel", "pointerdown", "keydown", "hashchange", "online"];
    if (scope === "public") events.push(navigationEvent, "popstate");
    let observer: IntersectionObserver | undefined;
    let detached = false;
    function onInput(event: Event) {
      if (detached) return;
      if (event.type === "online" && state !== "failed") return;
      if (event.type === "wheel" && state !== "waiting") return;
      if ("repeat" in event && event.repeat) return;
      // A gesture in a campaign dialog or another section shouldn't start
      // every deferred import. Keep hash jumps and connectivity recovery global.
      if (
        event.target !== window &&
        event.target instanceof Element &&
        !event.target.closest(marker)
      )
        return;
      activate();
    }
    function onFocus(event: FocusEvent) {
      if (!detached && event.target instanceof Element && event.target.closest(marker)) activate();
    }
    function cleanup() {
      if (detached) return;
      detached = true;
      observer?.disconnect();
      for (const event of events) window.removeEventListener(event, onInput, { capture: true });
      document.removeEventListener("focusin", onFocus, { capture: true });
    }
    if (targets.length && canWaitForApproach(scope) && !document.activeElement?.closest(marker)) {
      const shells = new Set(
        Array.from(targets, (target) => target.closest(".section-shell, .shell-footer") ?? target)
      );
      // On inner pages the only star layers may be in the footer. Warm them
      // before a scroll reaches it, without measuring its skipped descendants.
      const footerOnly =
        scope === "public" && [...shells].every((shell) => shell.matches(".shell-footer"));
      observer = new IntersectionObserver(
        (entries) => {
          if (!detached && state === "waiting" && entries.some((entry) => entry.isIntersecting))
            activate();
        },
        { rootMargin: (!footerOnly && approachMargin?.()) || "640px 0px" }
      );
      for (const shell of shells) observer.observe(shell);
    } else if (state === "waiting") activate();
    for (const event of events)
      window.addEventListener(event, onInput, { capture: true, passive: true });
    document.addEventListener("focusin", onFocus, true);
    void ready.then(cleanup);
    return cleanup;
  }
  return { ready, observe, activate };
}
