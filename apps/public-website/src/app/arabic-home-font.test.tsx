import { runInNewContext } from "node:vm";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ArabicHomeFont } from "./arabic-home-font";

vi.mock("./fonts", () => ({
  notoSansArabic: { style: { fontFamily: '"Noto Sans Arabic", "Noto Sans Arabic Fallback"' } }
}));

const home = { language: "ar", nonce: "fixture", path: "/" } as const;

function prepare(load?: (font: string, text: string) => Promise<unknown>) {
  const script = ArabicHomeFont(home);
  if (!script) throw new Error("Missing Arabic Home font bootstrap");

  const properties = new Map<string, string>();
  const style = {
    getPropertyValue: (key: string) => properties.get(key) ?? "",
    removeProperty: vi.fn((key: string) => properties.delete(key)),
    setProperty: (key: string, value: string) => properties.set(key, value)
  };
  const setTimeout = vi.fn<(callback: () => void, delay: number) => number>(() => 1);
  const clearTimeout = vi.fn();
  const dataset = {
    fallback: script.props["data-fallback"],
    family: script.props["data-family"]
  };
  runInNewContext(script.props.children, {
    clearTimeout,
    document: {
      currentScript: { dataset },
      documentElement: { style },
      fonts: load ? { load } : undefined
    },
    setTimeout
  });
  return { clearTimeout, properties, setTimeout, style };
}

describe("Arabic Home font discovery", () => {
  it("only emits a nonce-protected script for resolved Arabic Home paths", () => {
    expect(renderToStaticMarkup(<ArabicHomeFont {...home} path="/ar" />)).toContain(
      'nonce="fixture"'
    );
    expect(ArabicHomeFont({ ...home, language: "en" })).toBeNull();
    expect(ArabicHomeFont({ ...home, path: "/pricing" })).toBeNull();
    expect(ArabicHomeFont({ ...home, path: null })).toBeNull();
    expect(ArabicHomeFont({ ...home, nonce: undefined })).toBeNull();
  });

  it("uses the existing adjusted fallback and releases all subsets together", async () => {
    const load = vi.fn().mockResolvedValue([]);
    const { clearTimeout, properties, style } = prepare(load);
    expect(load).toHaveBeenCalledExactlyOnceWith('16px "Noto Sans Arabic"', "ا1✓");
    expect(properties.get("--font-arabic")).toBe('"Noto Sans Arabic Fallback"');
    await Promise.resolve();
    expect(clearTimeout).toHaveBeenCalledWith(1);
    expect(style.removeProperty).toHaveBeenCalledExactlyOnceWith("--font-arabic");
    expect(properties.size).toBe(0);
  });

  it("leaves regular CSS loading in charge on unsupported or failed loads", async () => {
    expect(prepare().properties.size).toBe(0);
    expect(
      prepare(() => {
        throw new Error("unsupported font");
      }).properties.size
    ).toBe(0);
    const { properties } = prepare(() => Promise.reject(new Error("offline")));
    await Promise.resolve();
    expect(properties.size).toBe(0);
  });

  it("bounds the wait and ignores late completion after a timeout", async () => {
    const { properties, setTimeout, style } = prepare(() => Promise.resolve([]));
    const [release, delay] = setTimeout.mock.calls[0]!;
    expect(delay).toBe(4000);
    release();
    expect(properties.size).toBe(0);
    await Promise.resolve();
    expect(style.removeProperty).toHaveBeenCalledTimes(1);
  });

  it("does not clear a newer font choice on completion", async () => {
    const { properties, style } = prepare(() => Promise.resolve([]));
    style.setProperty("--font-arabic", "replacement");
    await Promise.resolve();
    expect(properties.get("--font-arabic")).toBe("replacement");
    expect(style.removeProperty).not.toHaveBeenCalled();
  });
});
