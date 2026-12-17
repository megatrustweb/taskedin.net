import { afterEach, describe, expect, it, vi } from "vitest";

const frameworkMocks = vi.hoisted(() => ({
  headers: vi.fn().mockResolvedValue(new Headers()),
  readPublicColorScheme: vi.fn().mockResolvedValue("system")
}));

vi.mock("next/headers", () => ({ headers: frameworkMocks.headers }));
vi.mock("../shell/public-color-scheme-server", () => ({
  readPublicColorScheme: frameworkMocks.readPublicColorScheme
}));
vi.mock("next/font/google", () => ({
  Inter: () => ({ variable: "--font-inter" }),
  Montserrat_Alternates: () => ({ variable: "--font-display" }),
  Noto_Sans_Arabic: () => ({ variable: "--font-arabic" })
}));

import RootLayout from "../../app/layout";
import {
  publicPageLoaderPreferenceReducer,
  resolvePublicPageLoaderEnabled
} from "./public-page-loader-preference";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("resolvePublicPageLoaderEnabled", () => {
  it("preserves an explicit disabled Site Settings preference", async () => {
    expect(resolvePublicPageLoaderEnabled({ publicPageLoaderEnabled: false })).toBe(false);
  });

  it("preserves an explicit enabled Site Settings preference", () => {
    expect(resolvePublicPageLoaderEnabled({ publicPageLoaderEnabled: true })).toBe(true);
  });

  it("defaults safely to enabled when Site Settings are missing", () => {
    expect(resolvePublicPageLoaderEnabled(undefined)).toBe(true);
    expect(resolvePublicPageLoaderEnabled(null)).toBe(true);
  });

  it("synchronizes each page response into persistent loader state", () => {
    expect(
      publicPageLoaderPreferenceReducer(true, {
        siteSettings: { publicPageLoaderEnabled: false },
        type: "synchronize"
      })
    ).toBe(false);
    expect(
      publicPageLoaderPreferenceReducer(false, {
        siteSettings: { publicPageLoaderEnabled: true },
        type: "synchronize"
      })
    ).toBe(true);
  });

  it("does not make a separate API request while resolving the root layout", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: () => Promise.resolve({ enabled: false }),
      ok: true,
      status: 200,
      statusText: "OK"
    });
    vi.stubGlobal("fetch", fetchMock);

    await RootLayout({ children: null });

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
