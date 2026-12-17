import { describe, expect, it, vi } from "vitest";

import {
  adminRouteNavigationStartEvent,
  dispatchAdminRouteNavigationStart,
  readAdminRouteNavigationStart
} from "./admin-route-progress-core";

describe("Admin route progress events", () => {
  it("dispatches one typed start event with the approved destination", () => {
    const target = new EventTarget();
    const listener = vi.fn((event: Event) => readAdminRouteNavigationStart(event));
    target.addEventListener(adminRouteNavigationStartEvent, listener);

    dispatchAdminRouteNavigationStart("/pages/templates/new", target);

    expect(listener).toHaveBeenCalledOnce();
    expect(listener.mock.results[0]?.value).toBe("/pages/templates/new");
  });

  it("rejects malformed route-progress events", () => {
    expect(readAdminRouteNavigationStart(new Event("other"))).toBeNull();
  });
});
