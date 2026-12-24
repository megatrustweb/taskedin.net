import { runInNewContext } from "node:vm";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ArabicHomeFont } from "./arabic-home-font";

vi.mock("./fonts", () => ({
  notoSansArabic: { style: { fontFamily: '"Noto Sans Arabic", "Noto Sans Arabic Fallback"' } }
}));

const home = { language: "ar", nonce: "fixture", path: "/" } as const;

function prepare(load?: (font: string, text: string) => Promise<unknown>, override = "") {
  const script = ArabicHomeFont(home);
  if (!script) throw new Error("Missing Arabic Home font bootstrap");

  const style = {
    getPropertyValue: () => override,
    removeProperty: vi.fn(),
    setProperty: vi.fn()
  };
  runInNewContext(script.props.children, {
    document: {
      currentScript: { dataset: { family: script.props["data-family"] } },
      documentElement: { style },
      fonts: load ? { load } : undefined
    }
  });
  expect(style.setProperty).not.toHaveBeenCalled();
  expect(style.removeProperty).not.toHaveBeenCalled();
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

  it("requests all three subsets without invalidating the root font variable", () => {
    const load = vi.fn().mockResolvedValue([]);
    prepare(load);
    expect(load).toHaveBeenCalledExactlyOnceWith('16px "Noto Sans Arabic"', "ا1✓");
    prepare(load, "replacement");
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("leaves CSS in charge when the font API is unsupported or a load fails", () => {
    prepare();
    prepare(() => {
      throw new Error("unsupported font");
    });
    prepare(() => Promise.reject(new Error("offline")));
  });
});
