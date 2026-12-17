import { describe, expect, it } from "vitest";

import {
  ADMIN_LOCALE_COOKIE,
  getAdminDirection,
  getAdminIntlLocale,
  isAdminLocale,
  resolveAdminLocale
} from "./admin-locale";

describe("Admin locale contract", () => {
  it("accepts only the two approved Admin locales", () => {
    expect(isAdminLocale("en")).toBe(true);
    expect(isAdminLocale("ar")).toBe(true);
    expect(isAdminLocale("EN")).toBe(false);
    expect(isAdminLocale("ar-EG")).toBe(false);
    expect(isAdminLocale("")).toBe(false);
    expect(isAdminLocale(null)).toBe(false);
  });

  it("falls back to English for absent or malformed preferences", () => {
    expect(resolveAdminLocale(undefined)).toBe("en");
    expect(resolveAdminLocale(null)).toBe("en");
    expect(resolveAdminLocale("fr")).toBe("en");
    expect(resolveAdminLocale("ar")).toBe("ar");
  });

  it("maps locales to the approved direction and Intl locale", () => {
    expect(getAdminDirection("en")).toBe("ltr");
    expect(getAdminDirection("ar")).toBe("rtl");
    expect(getAdminIntlLocale("en")).toBe("en-GB");
    expect(getAdminIntlLocale("ar")).toBe("ar-EG");
    expect(ADMIN_LOCALE_COOKIE).toBe("taskedin_admin_locale");
  });
});
