import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ManagedText } from "./managed-text";

describe("ManagedText", () => {
  it("keeps ordinary text on the minimal escaped server path", () => {
    const markup = renderToStaticMarkup(<ManagedText text={"Safe <script>alert('no')</script>"} />);

    expect(markup).toBe("Safe &lt;script&gt;alert(&#x27;no&#x27;)&lt;/script&gt;");
    expect(markup).not.toContain("cms-managed-text");
    expect(markup).not.toContain("<script>");
  });

  it("renders static and multiple highlights without a rotation node", () => {
    const markup = renderToStaticMarkup(
      <ManagedText
        text={
          "Build <highlight>clear plans</highlight>\nwith <highlight>real accountability</highlight>"
        }
      />
    );

    expect(markup.match(/cms-managed-text__highlight/g)).toHaveLength(2);
    expect(markup).toContain(">clear plans</span>\nwith ");
    expect(markup).toContain(">real accountability</span>");
    expect(markup).not.toContain("cms-managed-text__rotation");
    expect(markup).not.toContain("&lt;highlight&gt;");
  });

  it("renders highlighted rotation with stable marker-free accessible text", () => {
    const markup = renderToStaticMarkup(
      <ManagedText text={"Build <highlight>[clearer / smarter]</highlight> [plans / tasks]"} />
    );

    expect(markup).toContain('class="cms-managed-text__rotation cms-managed-text__highlight"');
    expect(markup).toContain('<span class="sr-only">Build clearer plans</span>');
    expect(markup).not.toContain("highlight&gt;");
    expect(markup).not.toContain("smarter");
    expect(markup).not.toContain("tasks");
  });
});
