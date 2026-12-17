import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../i18n/test-utils";
import ForgotPasswordPage from "./forgot-password/page";
import LoginPage from "./login/page";
import ResetPasswordPage from "./reset-password/page";
import { resetPasswordSchema } from "./reset-password/reset-password-schema";

const replace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace })
}));

vi.mock("../lib/auth-context", () => ({
  useAuth: () => ({
    isLoading: false,
    login: vi.fn(),
    staff: null
  })
}));

function renderArabic(page: React.ReactNode) {
  return renderToStaticMarkup(<AdminI18nTestProvider locale="ar">{page}</AdminI18nTestProvider>);
}

describe("localized authentication pages", () => {
  beforeEach(() => replace.mockClear());

  it("renders Login in Arabic", () => {
    const markup = renderArabic(<LoginPage />);
    expect(markup).toContain("مرحبًا بعودتك");
    expect(markup).toContain("البريد الإلكتروني");
    expect(markup).toContain("تسجيل الدخول");
    expect(markup).not.toContain("Welcome back");
    expect(markup).not.toContain("سجّل الدخول لإدارة محتوى تاسكدين");
    expect(markup).not.toContain("الدخول مخصص لفريق إدارة المحتوى");
  });

  it("renders Forgot Password in Arabic", () => {
    const markup = renderArabic(<ForgotPasswordPage />);
    expect(markup).toContain("هل نسيت كلمة المرور؟");
    expect(markup).toContain("إرسال تعليمات إعادة التعيين");
    expect(markup).toContain("العودة إلى تسجيل الدخول");
  });

  it("renders Reset Password in Arabic", () => {
    const markup = renderArabic(<ResetPasswordPage />);
    expect(markup).toContain("تعيين كلمة مرور جديدة");
    expect(markup).toContain("تأكيد كلمة المرور");
    expect(markup).toContain("إعادة تعيين كلمة المرور");
  });

  it("matches the backend 12-character reset password contract", () => {
    expect(
      resetPasswordSchema.safeParse({
        token: "token",
        password: "elevenchars",
        confirmPassword: "elevenchars"
      }).success
    ).toBe(false);
    expect(
      resetPasswordSchema.safeParse({
        token: "token",
        password: "twelve-chars",
        confirmPassword: "twelve-chars"
      }).success
    ).toBe(true);
  });
});
