import { describe, expect, it } from "vitest";

import {
  isManagedHighlightTextField,
  isManagedRotatingTextField,
  managedRotatingTextAtStep,
  parseManagedRotatingText,
  TASKEDIN_HIGHLIGHT_INPUT_HINT,
  TASKEDIN_ROTATION_INPUT_HINT
} from "./managed-rotating-text.ts";

describe("managed rotating text", () => {
  it("keeps CMS text without a valid bracket group static", () => {
    expect(parseManagedRotatingText("Organize your team's work")).toEqual({
      hasHighlight: false,
      hasRotation: false,
      segments: [{ kind: "static", text: "Organize your team's work" }]
    });
    expect(managedRotatingTextAtStep("Keep [ordinary brackets] visible")).toBe(
      "Keep [ordinary brackets] visible"
    );
  });

  it("parses slash-separated bracket alternatives and preserves surrounding spaces", () => {
    const source =
      "Build [clearer plans / smarter tasks / focused teams / aligned goals] " +
      "with real-time visibility, accountability, and control.";

    expect(parseManagedRotatingText(source)).toEqual({
      hasHighlight: false,
      hasRotation: true,
      segments: [
        { kind: "static", text: "Build " },
        {
          kind: "rotation",
          options: ["clearer plans", "smarter tasks", "focused teams", "aligned goals"]
        },
        { kind: "static", text: " with real-time visibility, accountability, and control." }
      ]
    });
  });

  it("drives every bracket group from the same sequence step", () => {
    const source =
      "Build [clearer / smarter / focused / aligned] [plans / tasks / teams / goals] " +
      "with real-time visibility, accountability, and control.";

    expect(managedRotatingTextAtStep(source, 0)).toBe(
      "Build clearer plans with real-time visibility, accountability, and control."
    );
    expect(managedRotatingTextAtStep(source, 1)).toBe(
      "Build smarter tasks with real-time visibility, accountability, and control."
    );
    expect(managedRotatingTextAtStep(source, 2)).toBe(
      "Build focused teams with real-time visibility, accountability, and control."
    );
    expect(managedRotatingTextAtStep(source, 3)).toBe(
      "Build aligned goals with real-time visibility, accountability, and control."
    );
  });

  it("supports Arabic options and optional paired quotes", () => {
    const source = "ابنِ [«خططًا أوضح» / «مهام أذكى» / «فرقًا أكثر تركيزًا»] اليوم";

    expect(managedRotatingTextAtStep(source, 1)).toBe("ابنِ مهام أذكى اليوم");
  });

  it("preserves malformed or single-option bracket syntax as authored text", () => {
    expect(managedRotatingTextAtStep("Keep [steady]")).toBe("Keep [steady]");
    expect(managedRotatingTextAtStep("Keep [first / second")).toBe("Keep [first / second");
  });

  it("continues rendering legacy saved tag values during the authoring migration", () => {
    const legacy = 'Choose <taskedin-rotate>"speed", "clarity"</taskedin-rotate> today.';

    expect(managedRotatingTextAtStep(legacy, 1)).toBe("Choose clarity today.");
    expect(TASKEDIN_ROTATION_INPUT_HINT).not.toContain("taskedin-rotate");
    expect(TASKEDIN_ROTATION_INPUT_HINT).toContain("[clearer plans / smarter tasks");
  });

  it("parses static highlights while preserving surrounding spaces and newlines", () => {
    expect(
      parseManagedRotatingText(
        "An integrated system\nthat brings your <highlight>operational processes</highlight> together"
      )
    ).toEqual({
      hasHighlight: true,
      hasRotation: false,
      segments: [
        { kind: "static", text: "An integrated system\nthat brings your " },
        { kind: "static", text: "operational processes", highlighted: true },
        { kind: "static", text: " together" }
      ]
    });
  });

  it("parses multiple English and Arabic highlight groups", () => {
    expect(
      parseManagedRotatingText(
        "Build <highlight>clear plans</highlight> with <highlight>real accountability</highlight>"
      )
    ).toMatchObject({
      hasHighlight: true,
      segments: [
        { kind: "static", text: "Build " },
        { kind: "static", text: "clear plans", highlighted: true },
        { kind: "static", text: " with " },
        { kind: "static", text: "real accountability", highlighted: true }
      ]
    });
    expect(
      managedRotatingTextAtStep("نظام يجمع <highlight>عملياتك التشغيلية</highlight> معًا")
    ).toBe("نظام يجمع عملياتك التشغيلية معًا");
  });

  it("parses rotation inside a highlight and keeps multiple groups synchronized", () => {
    const parsed = parseManagedRotatingText(
      "Build <highlight>[clearer / smarter]</highlight> [plans / tasks]"
    );

    expect(parsed).toEqual({
      hasHighlight: true,
      hasRotation: true,
      segments: [
        { kind: "static", text: "Build " },
        { kind: "rotation", options: ["clearer", "smarter"], highlighted: true },
        { kind: "static", text: " " },
        { kind: "rotation", options: ["plans", "tasks"] }
      ]
    });
    expect(managedRotatingTextAtStep(parsed, 0)).toBe("Build clearer plans");
    expect(managedRotatingTextAtStep(parsed, 1)).toBe("Build smarter tasks");
  });

  it.each([
    "Keep <highlight></highlight> literal",
    "Keep <highlight>open literal",
    "Keep </highlight>close literal",
    "Keep </highlight>reversed<highlight> literal",
    "Keep <highlight>outer <highlight>inner</highlight></highlight> literal"
  ])("preserves invalid highlight syntax as authored text: %s", (source) => {
    const parsed = parseManagedRotatingText(source);

    expect(parsed.hasHighlight).toBe(false);
    expect(managedRotatingTextAtStep(parsed)).toBe(source);
  });

  it("keeps unknown HTML-like text static and removes only valid highlight markers", () => {
    const source = "Use <script>alert('no')</script> and <highlight>safe text</highlight>";
    const parsed = parseManagedRotatingText(source);

    expect(parsed.segments).toContainEqual({
      kind: "static",
      text: "Use <script>alert('no')</script> and "
    });
    expect(managedRotatingTextAtStep(parsed)).toBe(
      "Use <script>alert('no')</script> and safe text"
    );
    expect(managedRotatingTextAtStep(parsed)).not.toContain("<highlight>");
  });

  it("provides highlight guidance only for supported title-like fields", () => {
    expect(["title", "heading", "subtitle", "hubText"].every(isManagedHighlightTextField)).toBe(
      true
    );
    expect(isManagedHighlightTextField("description")).toBe(false);
    expect(isManagedHighlightTextField("summary")).toBe(false);
    expect(isManagedHighlightTextField("primaryCtaLabel")).toBe(false);
    expect(TASKEDIN_HIGHLIGHT_INPUT_HINT).toContain("<highlight>");
    expect(TASKEDIN_HIGHLIGHT_INPUT_HINT).toContain("[clearer / smarter]");
  });

  it("identifies only reusable display-text fields for the Admin hint", () => {
    expect(
      ["title", "heading", "subtitle", "description", "summary", "hubText"].every(
        isManagedRotatingTextField
      )
    ).toBe(true);
    expect(isManagedRotatingTextField("primaryCtaLabel")).toBe(false);
  });
});
