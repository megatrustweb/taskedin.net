import { describe, expect, it } from "vitest";

import { previewDestination, previewImage } from "./preview-destination";

const site = { origin: "https://public.example.test", pathname: "/articles/guide" };

describe("public link preview destinations", () => {
  it.each([
    ["/", "/"],
    ["/en/features/project-task-management", "/en/features/project-task-management"],
    ["/المدونة/إدارة-المهام-في-تاسكدين", encodeURI("/المدونة/إدارة-المهام-في-تاسكدين")],
    [site.origin + "/blogs/post?utm_campaign=launch&token=private#section", "/blogs/post"],
    ["/blogs?category=design&page=2&q=sensitive", "/blogs?category=design&page=2"]
  ])("previews only public fields on %s", (href, path) => {
    expect(previewDestination(href, site)).toEqual({ host: "public.example.test", path });
  });

  it.each([
    "#item",
    "/articles/guide#intro",
    "tel:100",
    "mailto:info@example.test",
    "javascript:void(0)",
    "https://user:pass@public.example.test/secret",
    "//example.test",
    "/api/v1/public",
    "/API",
    "/en/api/v1",
    "/uploads/media/id",
    "/admin-preview/private",
    "/en/admin-preview",
    "/app-download/id",
    "/__sandbox/custom-code/item",
    "/_next/image",
    "/features/%2Fadmin",
    "/%61pi/private",
    "/%2e%2e/uploads/video",
    "/%ED%A0",
    "/%E0%A4%A",
    "/%zz",
    "/file.pdf",
    "/auth/reset?code=test"
  ])("ignores non-page or malformed link %s", (href) => {
    expect(previewDestination(href, site)).toBeNull();
  });

  it.each([
    "https://external.example.test/promotion?token=opaque#private",
    "https://public.example.test:8443/",
    "http://public.example.test/"
  ])("reduces other origins to a non-fetchable host label", (href) => {
    expect(previewDestination(href, site)).toEqual({ host: new URL(href).host, path: null });
  });
});

describe("preview imagery", () => {
  it("keeps local CMS assets and validated responsive candidates", () => {
    const media = "/uploads/media/item/cover.webp";
    const optimized = "/_next/image?url=" + encodeURIComponent(media) + "&w=320&q=75";
    expect(previewImage(site.origin + media, site.origin)).toBe(media);
    expect(previewImage(optimized, site.origin)).toBe(optimized);
  });

  it.each([
    "https://other.example.test/uploads/media/asset.jpg",
    "/uploads/media/a.jpg?signature=test",
    "/api/v1/images/image.png",
    "/uploads/media/a.html",
    "/_next/image?url=%2Fapi%2Fa.png&w=320&q=75",
    "/_next/image?url=https%3A%2F%2Fexample.test%2Fthumb.png&w=320&q=75"
  ])("does not request %s", (href) => {
    expect(previewImage(href, site.origin)).toBeNull();
  });
});
