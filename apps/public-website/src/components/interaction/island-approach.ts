export function canWaitForApproach() {
  return (
    typeof IntersectionObserver !== "undefined" &&
    !window.location.hash &&
    !document.querySelector('[data-admin-preview="true"]') &&
    !!document.querySelector(".site-main > .home-section--hero--homeHeroV2:first-of-type")
  );
}

// A single import powers every instance. Watch section shells rather than
// measuring children inside content-visibility:auto subtrees during startup.
export function createApproachGate(marker: string, preload: () => Promise<void>) {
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
    const events = ["wheel", "pointerdown", "keydown", "hashchange", "online"] as const;
    let observer: IntersectionObserver | undefined;
    let detached = false;
    function onInput(event: Event) {
      if (detached) return;
      if (event.type === "online" && state !== "failed") return;
      if (event.type === "wheel" && state !== "waiting") return;
      if ("repeat" in event && event.repeat) return;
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
    if (targets.length && canWaitForApproach() && !document.activeElement?.closest(marker)) {
      observer = new IntersectionObserver(
        (entries) => {
          if (!detached && state === "waiting" && entries.some((entry) => entry.isIntersecting))
            activate();
        },
        { rootMargin: "640px 0px" }
      );
      for (const target of targets) observer.observe(target.closest(".home-section") ?? target);
    } else if (state === "waiting") activate();
    for (const event of events)
      window.addEventListener(event, onInput, { capture: true, passive: true });
    document.addEventListener("focusin", onFocus, true);
    void ready.then(cleanup);
    return cleanup;
  }
  return { ready, observe, activate };
}
