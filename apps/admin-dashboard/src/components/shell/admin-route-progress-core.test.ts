import { describe, expect, it } from "vitest";

import {
  createAdminRoutePendingState,
  isAdminRoutePendingDestination,
  resolveAdminRouteSkeletonVariant,
  resolveTrackableAdminHref,
  type AdminNavigationIntent
} from "./admin-route-progress-core";

const baseIntent: AdminNavigationIntent = {
  altKey: false,
  button: 0,
  ctrlKey: false,
  currentHref: "/dashboard",
  destinationHref: "/pages?status=DRAFT",
  download: false,
  metaKey: false,
  origin: "http://localhost:3001",
  shiftKey: false,
  target: null
};

describe("resolveTrackableAdminHref", () => {
  it("returns a normalized same-origin Admin destination", () => {
    expect(resolveTrackableAdminHref(baseIntent)).toBe("/pages?status=DRAFT");
  });

  it("ignores the current route and hash-only navigation", () => {
    expect(
      resolveTrackableAdminHref({ ...baseIntent, destinationHref: "/dashboard#metrics" })
    ).toBeNull();
  });

  it("ignores external, downloaded, targeted, and modified navigation", () => {
    expect(
      resolveTrackableAdminHref({
        ...baseIntent,
        destinationHref: "https://taskedin.com/pages"
      })
    ).toBeNull();
    expect(resolveTrackableAdminHref({ ...baseIntent, download: true })).toBeNull();
    expect(resolveTrackableAdminHref({ ...baseIntent, target: "_blank" })).toBeNull();
    expect(resolveTrackableAdminHref({ ...baseIntent, ctrlKey: true })).toBeNull();
  });
});

describe("resolveAdminRouteSkeletonVariant", () => {
  it.each([
    ["/dashboard", "dashboard"],
    ["/pages", "pages-list"],
    ["/pages/?status=DRAFT#results", "pages-list"],
    ["/pages/new", "page-form"],
    ["/pages/page-123", "page-editor"],
    ["/pages/templates", "templates-list"],
    ["/pages/templates/new", "template-form"],
    ["/pages/templates/template-123", "template-editor"],
    ["/pages/blocks", "blocks-list"],
    ["/pages/blocks/block-123", "block-editor"],
    ["/popups", "popups-list"],
    ["/popups/types", "popups-list"],
    ["/popups/types/OFFER", "template-editor"],
    ["/popups/leads", "pages-list"],
    ["/popups/leads/lead-1", "template-editor"],
    ["/popups/popup-123/preview", "page-editor"],
    ["/popups/new", "template-editor"],
    ["/popups/popup-123", "template-editor"]
  ] as const)("maps %s to %s", (href, expected) => {
    expect(resolveAdminRouteSkeletonVariant(href)).toBe(expected);
  });

  it.each([
    "/settings/site",
    "/pages/page-123/preview",
    "/pages/templates/template-123/preview",
    "/pages/blocks/block-123/preview",
    "https://example.com/dashboard",
    "//example.com/pages",
    "not a valid admin href"
  ])("uses the neutral workspace skeleton for unsupported destination %s", (href) => {
    expect(resolveAdminRouteSkeletonVariant(href)).toBe("workspace");
  });
});

describe("createAdminRoutePendingState", () => {
  it("keeps the normalized destination and its route-shaped skeleton together", () => {
    expect(createAdminRoutePendingState("/pages/templates/new?source=blank")).toEqual({
      destinationHref: "/pages/templates/new?source=blank",
      skeletonVariant: "template-form"
    });
  });

  it("keeps unsupported destinations on the neutral workspace skeleton", () => {
    expect(createAdminRoutePendingState("/settings/site")).toEqual({
      destinationHref: "/settings/site",
      skeletonVariant: "workspace"
    });
  });
});

describe("isAdminRoutePendingDestination", () => {
  it("matches the committed path and query while ignoring a destination hash", () => {
    expect(
      isAdminRoutePendingDestination(
        "/pages/templates/new?source=blank",
        "/pages/templates/new?source=blank#editor"
      )
    ).toBe(true);
  });

  it.each([
    ["/pages", "/pages/new"],
    ["/pages?status=DRAFT", "/pages?status=PUBLISHED"],
    ["/dashboard", "https://example.com/dashboard"],
    ["not a valid current href", "/dashboard"]
  ])("does not finish a different or unsafe pending destination", (currentHref, pendingHref) => {
    expect(isAdminRoutePendingDestination(currentHref, pendingHref)).toBe(false);
  });
});
