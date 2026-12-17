import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { AdminMessageKey } from "./messages/catalog";
import { createAdminTranslator } from "./translator";

describe("Admin translator", () => {
  it("translates named interpolation without treating values as HTML", () => {
    const translator = createAdminTranslator("ar");
    const text = translator.t("common.feedback.welcome", {
      name: '<img src=x onerror="alert(1)">'
    });
    const markup = renderToStaticMarkup(createElement("span", null, text));

    expect(text).toBe('مرحبًا، <img src=x onerror="alert(1)">');
    expect(markup).toContain("&lt;img");
    expect(markup).not.toContain("<img");
  });

  it("returns the semantic key for a missing non-production message", () => {
    const translator = createAdminTranslator("ar");
    expect(translator.t("missing.key" as AdminMessageKey)).toBe("missing.key");
  });

  it.each([
    [0, "لم يتم تحديد أي عناصر"],
    [1, "تم تحديد عنصر واحد"],
    [2, "تم تحديد عنصرين"],
    [3, "تم تحديد ٣ عناصر"],
    [11, "تم تحديد ١١ عنصرًا"],
    [100, "تم تحديد ١٠٠ عنصر"]
  ] as const)("selects the Arabic plural form for %s", (count, expected) => {
    expect(createAdminTranslator("ar").plural("common.selection.count", count)).toBe(expected);
  });

  it("selects English plural forms and injects a localized count", () => {
    const translator = createAdminTranslator("en");
    expect(translator.plural("common.selection.count", 1)).toBe("1 item selected");
    expect(translator.plural("common.selection.count", 2)).toBe("2 items selected");
  });
});
