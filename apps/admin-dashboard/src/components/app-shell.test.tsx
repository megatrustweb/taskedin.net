import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nTestProvider } from "../i18n/test-utils";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams()
}));

vi.mock("../lib/auth-context", () => ({
  useAuth: () => ({
    api: {},
    isLoading: true,
    logout: vi.fn(async () => undefined),
    staff: null,
    transition: null
  })
}));

import { buildLoginRedirect, ProtectedShell } from "./app-shell";

describe("buildLoginRedirect", () => {
  it("preserves the current tab path, query, and transition reason", () => {
    expect(buildLoginRedirect("/pages/blocks", "page=2&view=grid", "session-ended")).toBe(
      "/login?next=%2Fpages%2Fblocks%3Fpage%3D2%26view%3Dgrid&reason=session-ended"
    );
  });
});

describe("ProtectedShell session gate", () => {
  it("renders a branded, accessible staff-session status while authentication settles", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <ProtectedShell>Protected content</ProtectedShell>
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('class="staff-session-loader"');
    expect(markup).toContain('role="status"');
    expect(markup).toContain('aria-live="polite"');
    expect(markup).toContain("/brand/taskedin-favicon.png");
    expect(markup).toContain("Checking staff session");
    expect(markup).not.toContain("Protected content");
  });

  it("announces session restoration in Arabic", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <ProtectedShell>المحتوى المحمي</ProtectedShell>
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("جارٍ التحقق من جلسة العمل");
    expect(markup).toContain("جارٍ استعادة صلاحياتك ومساحة عمل إدارة المحتوى");
    expect(markup).not.toContain("Checking staff session");
  });
});
