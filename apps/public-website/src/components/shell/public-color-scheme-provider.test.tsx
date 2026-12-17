import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  PublicColorSchemeProvider,
  usePublicColorScheme
} from "./public-color-scheme-provider.client";

function PreferenceProbe() {
  const { preference } = usePublicColorScheme();
  return <span data-preference={preference}>{preference}</span>;
}

describe("PublicColorSchemeProvider", () => {
  it("exposes the server-rendered initial preference to its client boundary", () => {
    const markup = renderToStaticMarkup(
      <PublicColorSchemeProvider initialPreference="dark">
        <PreferenceProbe />
      </PublicColorSchemeProvider>
    );

    expect(markup).toContain('data-preference="dark"');
    expect(markup).toContain(">dark</span>");
  });

  it("rejects hook use outside the provider boundary", () => {
    expect(() => renderToStaticMarkup(<PreferenceProbe />)).toThrow(
      "usePublicColorScheme must be used within PublicColorSchemeProvider."
    );
  });
});
