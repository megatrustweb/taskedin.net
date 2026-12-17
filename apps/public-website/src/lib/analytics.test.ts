import { afterEach, describe, expect, it, vi } from "vitest";
import { eventNameForExternalKey } from "./analytics-events";
import { activateTracking, trackEvent, trackFormResult } from "./analytics";

function start(ga4 = true, gtm = true) {
  const dataLayer: Array<Record<string, unknown>> = [];
  const gtag = vi.fn();
  const location = {
    origin: "https://taskedin.example",
    pathname: "/features",
    search: "?email=private"
  };
  vi.stubGlobal("window", { dataLayer, gtag, location });
  const stop = activateTracking({
    groups: ["forms", "actions"],
    ga4,
    gtm,
    language: "en",
    purpose: "FEATURES_INDEX"
  });
  return { stop, gtag, dataLayer, location };
}

describe("analytics helpers", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("maps CMS external link keys to event names", () => {
    expect(eventNameForExternalKey("FREE_TRIAL")).toBe("free_trial_cta_click");
    expect(eventNameForExternalKey("APP_STORE")).toBe("app_store_click");
    expect(eventNameForExternalKey("unknown")).toBe("external_link_click");
  });

  it.each([
    ["ar", "/المميزات"],
    ["en", "/en/features"]
  ])(
    "dispatches all five event groups to isolated GA and GTM mocks in %s",
    (language, pathname) => {
      const gtag = vi.fn();
      const dataLayer: Array<Record<string, unknown>> = [];
      const origin = "https://taskedin.example";
      vi.stubGlobal("window", {
        gtag,
        dataLayer,
        location: { origin, pathname, search: "?token=private", hash: "#private" }
      });
      vi.stubGlobal("document", { referrer: "https://other.example/private?token=private" });
      const stop = activateTracking({
        groups: ["views", "engagement", "actions", "downloads", "forms"],
        gtm: true,
        ga4: true,
        language,
        purpose: "FEATURES_INDEX"
      });
      try {
        trackEvent("page_view");
        trackEvent("scroll_depth", { percent_scrolled: 75 });
        trackEvent("navigation_click", { placement: "header", link_type: "internal" });
        trackEvent("google_play_click");
        trackFormResult("service", true);
        const expected = [
          "page_view",
          "scroll_depth",
          "navigation_click",
          "google_play_click",
          "service_request_submit_success",
          "generate_lead"
        ];
        expect(dataLayer.map((row) => row.event)).toEqual(expected);
        expect(gtag.mock.calls.map((row) => row[1])).toEqual(expected);
        expect(dataLayer[0]).toMatchObject({
          language,
          page_referrer: "https://other.example",
          page_location: origin + pathname
        });
        expect(gtag.mock.calls[1]?.[2]).toMatchObject({ language, percent_scrolled: 75 });
        expect(JSON.stringify([gtag.mock.calls, dataLayer])).not.toContain("private");
      } finally {
        stop();
      }
    }
  );

  it("pushes events to dataLayer and gtag when configured", () => {
    const { dataLayer, gtag, stop } = start();

    trackEvent("service_request_submit_success", { requestTypeSelected: true });

    expect(dataLayer).toMatchObject([
      {
        event: "service_request_submit_success",
        requestTypeSelected: true,
        language: "en",
        page_location: "https://taskedin.example/features"
      }
    ]);
    expect(gtag).toHaveBeenCalledWith(
      "event",
      "service_request_submit_success",
      expect.objectContaining({
        requestTypeSelected: true
      })
    );
    stop();
  });
  it("filters sensitive fields, preview navigation and disabled event families", () => {
    const { dataLayer, gtag, stop, location } = start(false, true);
    trackEvent("page_view");
    trackEvent("scroll_depth", { percent_scrolled: 25 });
    trackEvent("navigation_click", {
      label: "private",
      email: "private",
      planKey: "bad@private",
      event: "unexpected"
    });
    location.pathname = "/admin-preview/private";
    trackEvent("navigation_click");
    stop();
    location.pathname = "/";
    trackEvent("navigation_click");
    expect(dataLayer).toHaveLength(1);
    expect(JSON.stringify(dataLayer)).not.toMatch(/private|unexpected/);
    expect(gtag).not.toHaveBeenCalled();
  });
  it("emits one lead event on success and keeps provider exceptions isolated", () => {
    const { dataLayer, gtag, stop } = start(true, false);
    trackFormResult("quote", true);
    trackFormResult("popup", false);
    expect(gtag.mock.calls.map((row) => row[1])).toEqual([
      "pricing_quote_submit_success",
      "generate_lead",
      "popup_lead_submit_failure"
    ]);
    expect(dataLayer).toHaveLength(0);
    gtag.mockImplementation(() => {
      throw new Error("provider unavailable");
    });
    expect(() => trackFormResult("service", true)).not.toThrow();
    stop();
  });
});
