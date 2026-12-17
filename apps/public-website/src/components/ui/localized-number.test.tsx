import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LocalizedNumber, LocalizedTextWithNumbers } from "./localized-number";

describe("localized numeric text", () => {
  it("isolates a complete Arabic numeric value from the surrounding RTL flow", () => {
    const markup = renderToStaticMarkup(<LocalizedNumber language="ar" value="+1,119" />);

    expect(markup).toContain('class="cms-localized-number"');
    expect(markup).toContain('dir="ltr"');
    expect(markup).toContain('lang="ar"');
    expect(markup).toContain("+١,١١٩");
  });

  it("isolates only numeric runs inside Arabic prose", () => {
    const markup = renderToStaticMarkup(
      <LocalizedTextWithNumbers language="ar" text="وفّر 20% عند دفع 1,119 E£" />
    );

    expect(markup).toContain("وفّر ");
    expect(markup).toContain('<bdi class="cms-localized-number" dir="ltr" lang="ar">٢٠%</bdi>');
    expect(markup).toContain(
      '<bdi class="cms-localized-number" dir="ltr" lang="ar">١,١١٩</bdi> E£'
    );
  });
});
