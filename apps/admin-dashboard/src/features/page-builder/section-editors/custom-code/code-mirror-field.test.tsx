import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { CodeMirrorField, getCodeMirrorLanguageExtension } from "./code-mirror-field";

describe("CodeMirrorField", () => {
  it.each(["html", "css", "javascript"] as const)(
    "selects the %s language extension",
    (language) => {
      expect(getCodeMirrorLanguageExtension(language)).toBeTruthy();
    }
  );

  it("keeps the code shell LTR and wires accessible label, help, and error IDs", () => {
    const markup = renderToStaticMarkup(
      <CodeMirrorField
        error="Review the HTML source."
        help="HTML for the selected language."
        id="custom-html"
        label="HTML source"
        language="html"
        onChange={vi.fn()}
        value="<p>Hello</p>"
      />
    );

    expect(markup).toContain('dir="ltr"');
    expect(markup).toContain('data-code-language="html"');
    expect(markup).toContain('aria-label="HTML source"');
    expect(markup).toContain('aria-describedby="custom-html-help custom-html-error"');
    expect(markup).toContain('id="custom-html-help"');
    expect(markup).toContain('id="custom-html-error"');
    expect(markup).not.toContain("dangerouslySetInnerHTML");
  });
});
