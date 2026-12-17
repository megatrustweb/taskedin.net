import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import type { MediaFile } from "../../lib/types";
import { MediaThumbnail } from "./media-thumbnail";
import { MediaViewerDialog } from "./media-viewer-dialog";

// Portals require a browser; keep the actual viewer content under test in SSR.
vi.mock("./media-dialog", () => ({
  MediaDialog: ({ children }: { children: ReactNode }) => children
}));

const placeholder = {
  id: "missing-logo",
  fileName: "local-logo-placeholder.svg",
  storageProvider: "LOCAL_PLACEHOLDER",
  storageKey: "local/logo-placeholder.svg",
  publicUrl: null,
  mimeType: "image/svg+xml",
  category: "LOGO",
  fileType: "IMAGE",
  fileSize: 0,
  createdAt: "2026-09-13T00:00:00Z",
  updatedAt: "2026-09-13T00:00:00Z"
} satisfies MediaFile;

describe("media thumbnails", () => {
  it.each(["image/svg+xml", "video/mp4", "application/pdf"])(
    "does not request or embed the current page for an unavailable %s preview",
    (mimeType) => {
      const html = renderToStaticMarkup(
        <AdminI18nTestProvider locale="en">
          <MediaViewerDialog item={{ ...placeholder, mimeType }} onClose={() => undefined} />
        </AdminI18nTestProvider>
      );
      expect(html).not.toMatch(/<(img|video|iframe|a)\b/);
      expect(html).toContain("No file has been uploaded");
      expect(html).not.toContain("Zoom in");
    }
  );

  it("renders the existing fallback without requesting an unbacked placeholder", () => {
    const html = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <MediaThumbnail item={placeholder} />
      </AdminI18nTestProvider>
    );
    expect(html).not.toContain("<img");
    expect(html).not.toContain("src=");
    expect(html).toContain("<svg");
  });

  it("renders an available image using its public URL", () => {
    const html = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <MediaThumbnail
          item={{ ...placeholder, publicUrl: "https://media.example.test/logo.svg" }}
        />
      </AdminI18nTestProvider>
    );
    expect(html).toContain("<img");
    expect(html).toContain('src="https://media.example.test/logo.svg"');
  });

  it("localizes video preview labels in Arabic without changing the filename", () => {
    const html = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <MediaThumbnail
          item={{
            ...placeholder,
            altTextAr: "عرض المنتج",
            mimeType: "video/mp4",
            fileName: "demo.mp4",
            publicUrl: "https://media.example.test/demo.mp4"
          }}
        />
      </AdminI18nTestProvider>
    );
    expect(html).toContain("معاينة فيديو: عرض المنتج");
    expect(html).toContain("demo.mp4");
  });
});
