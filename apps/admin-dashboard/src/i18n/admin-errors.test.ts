import { describe, expect, it } from "vitest";

import { localizeAdminError, localizeLoginError } from "./admin-errors";
import { createAdminTranslator } from "./translator";

describe("Admin error localization", () => {
  it.each([
    ["en", 401, "The email or password you entered is incorrect."],
    ["ar", 401, "البريد الإلكتروني أو كلمة المرور غير صحيحة."],
    ["en", 429, "Too many sign-in attempts. Try again shortly."],
    ["ar", 429, "محاولات تسجيل الدخول كثيرة جدًا. حاول مرة أخرى بعد قليل."]
  ] as const)("maps login status %s/%i to safe specific feedback", (locale, status, message) => {
    const error = Object.assign(new Error("private backend detail"), { status });

    expect(localizeLoginError(error, createAdminTranslator(locale))).toBe(message);
  });

  it.each([
    [3, "3 attempts remaining.", "تبقت ٣ محاولات."],
    [2, "2 attempts remaining.", "تبقت محاولتان."],
    [1, "1 attempt remaining.", "تبقت محاولة واحدة."]
  ] as const)(
    "adds the localized %i-attempt count without exposing backend prose",
    (attemptsRemaining, englishCount, arabicCount) => {
      const error = Object.assign(new Error("private backend detail"), {
        attemptsRemaining,
        status: 401
      });

      expect(localizeLoginError(error, createAdminTranslator("en"))).toBe(
        `The email or password you entered is incorrect. ${englishCount}`
      );
      expect(localizeLoginError(error, createAdminTranslator("ar"))).toBe(
        `البريد الإلكتروني أو كلمة المرور غير صحيحة. ${arabicCount}`
      );
    }
  );

  it("pluralizes the live retry countdown in both locales", () => {
    expect(createAdminTranslator("en").plural("auth.login.errors.retryCountdown", 61)).toBe(
      "Too many sign-in attempts. Try again in 61 seconds."
    );
    expect(createAdminTranslator("ar").plural("auth.login.errors.retryCountdown", 3)).toBe(
      "محاولات تسجيل الدخول كثيرة جدًا. حاول مرة أخرى خلال ٣ ثوانٍ."
    );
    expect(createAdminTranslator("ar").plural("auth.login.errors.retryCountdown", 1)).toBe(
      "محاولات تسجيل الدخول كثيرة جدًا. حاول مرة أخرى خلال ثانية واحدة."
    );
  });

  it("keeps login network and server failures recoverable without exposing backend details", () => {
    const translator = createAdminTranslator("en");

    expect(localizeLoginError(new TypeError("fetch failed"), translator)).toBe(
      "We couldn't connect to the service. Check your connection and try again."
    );
    expect(
      localizeLoginError(
        Object.assign(new Error("database connection secret"), { status: 500 }),
        translator
      )
    ).toBe("We couldn't sign you in right now. Try again.");
  });

  it("does not expose an arbitrary English backend message in Arabic", () => {
    const error = Object.assign(new Error("private backend detail"), { status: 500 });
    const result = localizeAdminError(
      error,
      createAdminTranslator("ar"),
      "common.errors.loadFailed"
    );

    expect(result).toBe("تعذر تحميل البيانات. حاول مرة أخرى.");
    expect(result).not.toContain("private backend detail");
  });

  it("uses the caller's operation fallback for unknown failures in both locales", () => {
    const error = new Error("unclassified detail");
    expect(localizeAdminError(error, createAdminTranslator("en"), "common.errors.saveFailed")).toBe(
      "We couldn't save your changes. Try again."
    );
    expect(localizeAdminError(error, createAdminTranslator("ar"), "common.errors.saveFailed")).toBe(
      "تعذر حفظ التغييرات. حاول مرة أخرى."
    );
  });

  it("maps known HTTP status classes without matching rendered English", () => {
    const conflict = Object.assign(new Error("row version mismatch"), { status: 409 });
    const forbidden = Object.assign(new Error("permission internal detail"), { status: 403 });

    expect(
      localizeAdminError(conflict, createAdminTranslator("ar"), "common.errors.saveFailed")
    ).toBe("عدّل شخص آخر هذا المحتوى. حدّث الصفحة وحاول مرة أخرى.");
    expect(
      localizeAdminError(forbidden, createAdminTranslator("en"), "common.errors.loadFailed")
    ).toBe("You don't have permission to complete this action.");
  });

  it("maps network failures to a localized recoverable message", () => {
    expect(
      localizeAdminError(
        new TypeError("fetch failed"),
        createAdminTranslator("ar"),
        "common.errors.loadFailed"
      )
    ).toBe("تعذر الاتصال بالخدمة. تحقق من اتصالك ثم حاول مرة أخرى.");
  });

  it("maps stable Staff domain codes without exposing backend prose", () => {
    const credentialSetup = Object.assign(new Error("private backend detail"), {
      status: 400,
      body: { code: "STAFF_CREDENTIAL_SETUP_REQUIRED" }
    });
    const lastAdmin = Object.assign(new Error("private backend detail"), {
      status: 409,
      body: { code: "LAST_ACTIVE_SUPER_ADMIN" }
    });

    expect(
      localizeAdminError(
        credentialSetup,
        createAdminTranslator("en"),
        "administration.staff.errors.save"
      )
    ).toBe("Enter a temporary password while setup-email delivery is unavailable.");
    expect(
      localizeAdminError(
        lastAdmin,
        createAdminTranslator("ar"),
        "administration.staff.errors.status"
      )
    ).toBe("يجب أن يظل مسؤول عام نشط واحد على الأقل في النظام.");
  });
});
