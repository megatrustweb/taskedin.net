import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  AdminI18nProvider,
  clearAdminLocaleTransition,
  prepareAdminLocaleTransition,
  shouldAnimateAdminLocaleChange,
  transitionAdminLocale,
  useAdminI18n
} from "./admin-i18n-provider";

const router = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn()
}));

vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
  router.push.mockReset();
  router.replace.mockReset();
  router.refresh.mockReset();
  vi.unstubAllGlobals();
});

describe("AdminI18nProvider", () => {
  it("commits state and document direction before persistence and refresh", () => {
    const sequence: string[] = [];
    const documentElement = { lang: "en", dir: "ltr" };

    transitionAdminLocale("ar", {
      documentElement,
      refresh: () => sequence.push("refresh"),
      secure: true,
      setCurrentLocale: () => sequence.push("state"),
      writeCookie: () => sequence.push("cookie")
    });

    expect(documentElement).toEqual({ lang: "ar", dir: "rtl" });
    expect(sequence).toEqual(["state", "cookie", "refresh"]);
  });

  it("publishes the server-selected locale to descendants", () => {
    let captured!: ReturnType<typeof useAdminI18n>;
    function Capture() {
      captured = useAdminI18n();
      return null;
    }

    renderToStaticMarkup(
      <AdminI18nProvider initialLocale="ar">
        <Capture />
      </AdminI18nProvider>
    );

    expect(captured).toMatchObject({ locale: "ar", direction: "rtl" });
    expect(captured.t("common.actions.save")).toBe("حفظ");
  });

  it("updates the document and cookie before refreshing the current route", () => {
    const sequence: string[] = [];
    const root = {
      lang: "en",
      dir: "ltr"
    };
    let cookie = "";
    vi.stubGlobal("document", {
      documentElement: root,
      get cookie() {
        return cookie;
      },
      set cookie(value: string) {
        sequence.push("cookie");
        cookie = value;
      }
    });
    vi.stubGlobal("window", { location: { protocol: "https:" } });
    router.refresh.mockImplementation(() => sequence.push("refresh"));

    let captured!: ReturnType<typeof useAdminI18n>;
    function Capture() {
      captured = useAdminI18n();
      return null;
    }
    renderToStaticMarkup(
      <AdminI18nProvider initialLocale="en">
        <Capture />
      </AdminI18nProvider>
    );

    captured.setLocale("ar");

    expect(root).toEqual({ lang: "ar", dir: "rtl" });
    expect(cookie).toBe(
      "taskedin_admin_locale=ar; Path=/; SameSite=Strict; Max-Age=31536000; Secure"
    );
    expect(sequence).toEqual(["cookie", "refresh"]);
    expect(router.refresh).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("animates locale changes only with native support and full motion", () => {
    expect(
      shouldAnimateAdminLocaleChange({ reducedMotion: false, supportsViewTransitions: true })
    ).toBe(true);
    expect(
      shouldAnimateAdminLocaleChange({ reducedMotion: true, supportsViewTransitions: true })
    ).toBe(false);
    expect(
      shouldAnimateAdminLocaleChange({ reducedMotion: false, supportsViewTransitions: false })
    ).toBe(false);
  });

  it("marks the destination direction and protects a newer transition from stale cleanup", () => {
    const root = {
      dataset: {} as {
        adminLocaleTransition?: string;
        adminLocaleTransitionId?: string;
      }
    };

    prepareAdminLocaleTransition(root, { id: "locale-2", locale: "ar" });
    expect(root.dataset).toEqual({
      adminLocaleTransition: "to-rtl",
      adminLocaleTransitionId: "locale-2"
    });

    clearAdminLocaleTransition(root, "locale-1");
    expect(root.dataset.adminLocaleTransition).toBe("to-rtl");

    clearAdminLocaleTransition(root, "locale-2");
    expect(root.dataset).toEqual({});

    prepareAdminLocaleTransition(root, { id: "locale-3", locale: "en" });
    expect(root.dataset.adminLocaleTransition).toBe("to-ltr");
  });
});
