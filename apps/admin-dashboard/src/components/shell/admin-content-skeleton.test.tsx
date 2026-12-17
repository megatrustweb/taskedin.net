import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminI18nTestProvider } from "../../i18n/test-utils";

import {
  AdminContentSkeleton,
  shouldShowInitialAdminListSkeleton,
  type AdminContentSkeletonVariant
} from "./admin-content-skeleton";

describe("AdminContentSkeleton", () => {
  it("keeps an already-loaded empty list visible during later refetches", () => {
    expect(shouldShowInitialAdminListSkeleton({ hasLoaded: false, isLoading: true })).toBe(true);
    expect(shouldShowInitialAdminListSkeleton({ hasLoaded: true, isLoading: true })).toBe(false);
    expect(shouldShowInitialAdminListSkeleton({ hasLoaded: false, isLoading: false })).toBe(false);
  });

  it("renders an accessible, stable loading workspace", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <AdminContentSkeleton />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain('role="status"');
    expect(markup).toContain("Loading Admin page");
    expect(markup).toContain("--skeleton-delay");
  });

  it.each(
    Object.entries({
      dashboard: [
        "dashboard-welcome",
        "dashboard-kpis",
        "activity-chart",
        "attention-queue",
        "content-breakdown",
        "operational-health",
        "recent-activity",
        "quick-actions"
      ],
      "pages-list": ["pages-header", "pages-filter-bar", "pages-table", "pages-pagination"],
      "templates-list": [
        "templates-header",
        "templates-filter-bar",
        "templates-table",
        "templates-pagination"
      ],
      "popups-list": ["popups-header", "popups-filter-bar", "popups-table", "popups-pagination"],
      "blocks-list": ["blocks-header", "blocks-filter-bar", "blocks-table", "blocks-pagination"],
      "blocks-grid": [
        "blocks-header",
        "blocks-filter-bar",
        "blocks-preview-grid",
        "blocks-pagination"
      ],
      "page-form": [
        "page-create-header",
        "page-basic-information",
        "localized-title-slug",
        "page-settings",
        "search-metadata-collapsed",
        "social-sharing-collapsed",
        "page-create-actions"
      ],
      "page-editor": [
        "page-editor-header",
        "page-data-disclosure",
        "page-data-form",
        "editor-toolbar",
        "preview-canvas",
        "section-inspector"
      ],
      "template-form": [
        "template-create-header",
        "template-metadata-form",
        "template-localized-name",
        "template-rich-description",
        "template-create-actions"
      ],
      "template-editor": [
        "template-editor-header",
        "template-identity",
        "template-metadata-form",
        "editor-toolbar",
        "preview-canvas",
        "section-inspector"
      ],
      "block-editor": [
        "block-editor-header",
        "block-identity-panel",
        "block-identity-fields",
        "editor-toolbar",
        "preview-canvas",
        "section-inspector"
      ],
      workspace: [
        "workspace-header",
        "workspace-primary",
        "workspace-secondary",
        "workspace-sidebar"
      ]
    } satisfies Record<AdminContentSkeletonVariant, readonly string[]>)
  )("renders the %s route shape", (variant, regions) => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <AdminContentSkeleton variant={variant as AdminContentSkeletonVariant} />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain(`data-skeleton-variant="${variant}"`);
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain('role="status"');
    for (const region of regions) {
      expect(markup).toContain(`data-skeleton-region="${region}"`);
    }
    if (variant === "dashboard") {
      expect(markup).not.toContain('data-skeleton-region="pages-header"');
    }
  });

  it("keeps the requested list destinations structurally distinct", () => {
    const wrap = (variant: AdminContentSkeletonVariant) =>
      renderToStaticMarkup(
        <AdminI18nTestProvider locale="en">
          <AdminContentSkeleton variant={variant} />
        </AdminI18nTestProvider>
      );
    const pages = wrap("pages-list");
    const templates = wrap("templates-list");
    const popups = wrap("popups-list");
    const blocks = wrap("blocks-list");

    expect(pages).toContain('data-skeleton-region="pages-table"');
    expect(pages).not.toContain('data-skeleton-region="templates-table"');
    expect(templates).toContain('data-skeleton-region="templates-table"');
    expect(templates).not.toContain('data-skeleton-region="blocks-table"');
    expect(popups).toContain('data-skeleton-region="popups-table"');
    expect(popups).not.toContain('data-skeleton-region="pages-table"');
    expect(blocks).toContain('data-skeleton-region="blocks-table"');
    expect(blocks).not.toContain('data-skeleton-region="pages-table"');
  });

  it("announces loading in Arabic", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <AdminContentSkeleton variant="page-form" />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain("جارٍ تحميل نموذج الصفحة");
  });
});
