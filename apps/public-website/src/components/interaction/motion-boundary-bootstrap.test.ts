import { describe, expect, it } from "vitest";

import { prepareStagedHero, markMotionControllerReady } from "./motion-boundary-bootstrap";

describe("motion bootstrap ownership", () => {
  it.each(["disabled", undefined])(
    "preserves Hero visibility when pre-paint staging is %s",
    (bootstrap) => {
      const element = { dataset: { motionState: "hero-prepared" } };
      expect(prepareStagedHero(element, bootstrap)).toBe(false);
      expect(element.dataset.motionState).toBe("visible");
    }
  );

  it("stages normal hydration once and preserves an already completed entrance", () => {
    const element = { dataset: { motionState: "hero-prepared" } };
    expect(prepareStagedHero(element, "enabled")).toBe(true);
    element.dataset.motionState = "hero-revealed";
    expect(prepareStagedHero(element, "ready")).toBe(false);
    expect(element.dataset.motionState).toBe("hero-revealed");
  });

  it.each(["enabled", "disabled"])(
    "records initialized observers independently of %s pre-paint state",
    (bootstrap) => {
      const root = { dataset: { motionBootstrap: bootstrap } as DOMStringMap };
      markMotionControllerReady(root);
      expect(root.dataset.motionControllerReady).toBe("true");
      expect(root.dataset.motionBootstrap).toBe(bootstrap === "enabled" ? "ready" : "disabled");
    }
  );
});
