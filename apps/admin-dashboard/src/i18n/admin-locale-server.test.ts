import { describe, expect, it } from "vitest";

import {
  getAdminMetadata,
  readAdminLocaleFromCookieStore,
  type AdminLocaleCookieStore
} from "./admin-locale-server";

function cookieStore(value?: string): AdminLocaleCookieStore {
  return {
    get: () => (value === undefined ? undefined : { value })
  };
}

describe("server Admin locale", () => {
  it("resolves only an allowlisted locale from the cookie store", () => {
    expect(readAdminLocaleFromCookieStore(cookieStore("ar"))).toBe("ar");
    expect(readAdminLocaleFromCookieStore(cookieStore("en"))).toBe("en");
    expect(readAdminLocaleFromCookieStore(cookieStore("AR"))).toBe("en");
    expect(readAdminLocaleFromCookieStore(cookieStore())).toBe("en");
  });

  it("builds localized metadata while preserving the Taskedin identity", () => {
    expect(getAdminMetadata("en")).toMatchObject({
      title: "Taskedin Admin",
      description: "Staff-only CMS dashboard for Taskedin."
    });
    expect(getAdminMetadata("ar")).toMatchObject({
      title: "لوحة تحكم تاسكدين",
      description: "نظام إدارة المحتوى المخصص لفريق تاسكدين."
    });
  });
});
