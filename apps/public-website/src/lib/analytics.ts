"use client";

import type { AnalyticsEventGroup } from "@taskedin/shared-types-validation";
type AnalyticsParams = Record<string, string | number | boolean | undefined>;
export interface TrackingScope {
  groups: readonly AnalyticsEventGroup[];
  ga4: boolean;
  gtm: boolean;
  language: string;
  purpose: string;
}

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
    gtag?: (command: "event", name: string, params?: AnalyticsParams) => void;
  }
}

let active: TrackingScope | undefined;
export function activateTracking(scope: TrackingScope) {
  active = scope;
  return () => {
    if (active === scope) active = undefined;
  };
}

function category(name: string): AnalyticsEventGroup {
  if (name === "page_view") return "views";
  if (name === "generate_lead" || name.includes("_submit_")) return "forms";
  if (/^(app_store|google_play|company_profile_download)_/.test(name)) return "downloads";
  if (/^(scroll_depth|onboarding_|faq_)/.test(name)) return "engagement";
  return "actions";
}

const tokens = new Set([
  "key",
  "action",
  "campaignId",
  "planKey",
  "featureId",
  "cardId",
  "tutorialId",
  "faqId",
  "billingPeriod",
  "placement",
  "form_type",
  "link_type"
]);
const counts = new Set(["featureIndex", "percent_scrolled", "index"]);
const flags = new Set(["featured", "requestTypeSelected"]);

function eventParams(params: AnalyticsParams) {
  const clean: AnalyticsParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (tokens.has(key) && typeof value === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(value))
      clean[key] = value;
    if (counts.has(key) && typeof value === "number" && Number.isSafeInteger(value))
      clean[key] = value;
    if (flags.has(key) && typeof value === "boolean") clean[key] = value;
  }
  return clean;
}

export function trackEvent(name: string, params: AnalyticsParams = {}) {
  if (
    !active ||
    typeof window === "undefined" ||
    !/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(name) ||
    !active.groups.includes(category(name))
  )
    return;
  const { location } = window;
  if (location.pathname.startsWith("/admin-preview")) return;
  const data = {
    ...eventParams(params),
    language: active.language,
    page_type: active.purpose,
    page_location: location.origin + location.pathname,
    page_referrer: referrerOrigin()
  };
  // Analytics must never change a submission outcome or interfere with navigation.
  if (active.gtm) {
    try {
      (window.dataLayer ??= []).push({ event: name, ...data });
    } catch {
      /* provider unavailable */
    }
  }
  if (active.ga4) {
    try {
      window.gtag?.("event", name, data);
    } catch {
      /* provider unavailable */
    }
  }
}

function referrerOrigin() {
  try {
    return new URL(document.referrer).origin;
  } catch {
    return "";
  }
}

export function trackFormResult(kind: "service" | "quote" | "popup", success: boolean) {
  const event =
    kind === "service" ? "service_request" : kind === "quote" ? "pricing_quote" : "popup_lead";
  const params = { form_type: kind };
  trackEvent(event + (success ? "_submit_success" : "_submit_failure"), params);
  if (success) trackEvent("generate_lead", params);
}
