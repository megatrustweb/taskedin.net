import { beforeEach, describe, expect, it, vi } from "vitest";

const fontFactories = vi.hoisted(() => ({
  inter: vi.fn(() => ({ variable: "--font-inter" })),
  montserratAlternates: vi.fn(() => ({ variable: "--font-display" })),
  notoSansArabic: vi.fn(() => ({ variable: "--font-arabic" }))
}));

vi.mock("next/font/google", () => ({
  Inter: fontFactories.inter,
  Montserrat_Alternates: fontFactories.montserratAlternates,
  Noto_Sans_Arabic: fontFactories.notoSansArabic
}));

describe("public font loading", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  it("does not globally preload fonts before the active locale is known", async () => {
    await import("./fonts");

    for (const factory of Object.values(fontFactories)) {
      expect(factory).toHaveBeenCalledWith(expect.objectContaining({ preload: false }));
    }
  });

  it("restores the managed Arabic family after its deferred download", async () => {
    await import("./fonts");

    expect(fontFactories.notoSansArabic).toHaveBeenCalledWith(
      expect.objectContaining({ display: "swap" })
    );
    expect(fontFactories.inter).toHaveBeenCalledWith(expect.objectContaining({ display: "swap" }));
    expect(fontFactories.montserratAlternates).toHaveBeenCalledWith(
      expect.objectContaining({ display: "swap" })
    );
  });
});
