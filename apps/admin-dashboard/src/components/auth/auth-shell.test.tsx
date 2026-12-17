import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { AuthShell } from "./auth-shell";
import { resolveNextPath } from "../../app/login/resolve-next-path";

describe("resolveNextPath", () => {
  it("accepts same-origin paths with queries and rejects external destinations", () => {
    expect(resolveNextPath("/pages/templates?status=ACTIVE")).toBe(
      "/pages/templates?status=ACTIVE"
    );
    expect(resolveNextPath("//evil.example")).toBe("/");
    expect(resolveNextPath("https://evil.example/pages")).toBe("/");
    expect(resolveNextPath(decodeURIComponent("%2F%2Fevil.example"))).toBe("/");
    expect(resolveNextPath("/%2Fevil.example")).toBe("/");
  });
});

describe("AuthShell", () => {
  it("provides a labelled staff-authentication surface with decorative motion isolated from assistive technology", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <AuthShell
          description="Use your staff credentials to continue."
          title="Welcome back"
          titleId="login-title"
        >
          <form aria-label="Sign in form">Form content</form>
        </AuthShell>
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('aria-labelledby="login-title"');
    expect(markup).toContain('<h1 id="login-title">Welcome back</h1>');
    expect(markup).toContain('alt="Taskedin"');
    expect(markup).toContain("Secure staff workspace");
    expect(markup).toContain('class="auth-shell__visual" aria-hidden="true"');
    expect(markup).toContain('aria-label="Sign in form"');
  });

  it("renders compact authentication content without the split decorative panel", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <AuthShell
          description="Request secure reset instructions."
          title="Forgot your password?"
          titleId="forgot-password-title"
          variant="compact"
        >
          <form aria-label="Request password reset">Form content</form>
        </AuthShell>
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('class="auth-shell auth-shell--compact"');
    expect(markup).not.toContain('class="auth-shell__visual"');
    expect(markup).toContain('<h1 id="forgot-password-title">Forgot your password?</h1>');
    expect(markup).toContain('aria-label="Request password reset"');
  });

  it("omits the description element when an authentication page has no supporting copy", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <AuthShell title="Welcome back" titleId="login-title">
          <form aria-label="Sign in form">Form content</form>
        </AuthShell>
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('<h1 id="login-title">Welcome back</h1>');
    expect(markup).not.toContain("Sign in to manage Taskedin content");
    expect(markup).not.toContain('<h1 id="login-title">Welcome back</h1><p>');
  });

  it("localizes the shared authentication chrome in Arabic", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <AuthShell description="وصف" title="مرحبًا بعودتك" titleId="login-title">
          <form>المحتوى</form>
        </AuthShell>
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("مساحة عمل آمنة للفريق");
    expect(markup).toContain("الوصول محمي بصلاحيات فريق العمل");
    expect(markup).toContain("نظام إدارة محتوى تاسكدين");
  });
});
