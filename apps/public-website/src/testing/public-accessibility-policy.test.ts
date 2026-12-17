import { describe, expect, it } from "vitest";

import { publicBlockingAxeViolations } from "./public-accessibility-policy";

function contrastNode({
  foreground = "#6ebbb9",
  html = '<span class="cms-managed-text__highlight">Text</span>'
}: {
  foreground?: string;
  html?: string;
} = {}) {
  return {
    all: [],
    any: [
      {
        data: { fgColor: foreground },
        id: "color-contrast",
        impact: "serious",
        message: "insufficient contrast"
      }
    ],
    failureSummary: "insufficient contrast",
    html,
    impact: "serious",
    none: [],
    target: [".target"]
  };
}

function violation(id: string, nodes = [contrastNode()]) {
  return {
    description: id,
    help: id,
    helpUrl: `https://example.invalid/${id}`,
    id,
    impact: "serious",
    nodes,
    tags: ["wcag2aa"]
  };
}

describe("public accessibility policy", () => {
  it("waives only the approved secondary-token contrast node", () => {
    expect(publicBlockingAxeViolations([violation("color-contrast")])).toEqual([]);
  });

  it("keeps a managed highlight contrast failure when the foreground token changes", () => {
    expect(
      publicBlockingAxeViolations([
        violation("color-contrast", [contrastNode({ foreground: "#70bdbb" })])
      ])
    ).toHaveLength(1);
  });

  it("keeps non-highlight nodes from a mixed color-contrast violation", () => {
    const result = publicBlockingAxeViolations([
      violation("color-contrast", [
        contrastNode(),
        contrastNode({ html: '<span class="other-copy">Text</span>' })
      ])
    ]);

    expect(result).toHaveLength(1);
    expect(result[0]?.nodes).toHaveLength(1);
    expect(result[0]?.nodes[0]?.html).toContain("other-copy");
  });

  it("does not treat a nested highlight as the Axe target", () => {
    const result = publicBlockingAxeViolations([
      violation("color-contrast", [
        contrastNode({
          html: '<p class="other-copy"><span class="cms-managed-text__highlight">Text</span></p>'
        })
      ])
    ]);

    expect(result).toHaveLength(1);
  });

  it("keeps every unrelated serious or critical violation", () => {
    expect(publicBlockingAxeViolations([violation("button-name")])).toHaveLength(1);
  });

  it("ignores non-blocking impacts without changing their policy", () => {
    const moderate = { ...violation("landmark-one-main"), impact: "moderate" };

    expect(publicBlockingAxeViolations([moderate])).toEqual([]);
  });
});
