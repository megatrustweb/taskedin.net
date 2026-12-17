import { defaultPublicNavigationMetadata } from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import type { ShellNavigationItem } from "../../lib/public-shell-model";
import { NavigationBranch } from "./site-navigation-branch.client";

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    prefetch
  }: {
    children: ReactNode;
    href: string;
    prefetch?: boolean;
  }) => (
    <a href={href} data-prefetch={prefetch === false ? "off" : "auto"}>
      {children}
    </a>
  )
}));

function item(id: string, children: ShellNavigationItem[] = []): ShellNavigationItem {
  return {
    id,
    children,
    columns: 1,
    featuredMedia: null,
    href: "/" + id,
    iconMedia: null,
    kind: "internal",
    label: id,
    linkCurrent: false,
    metadata: defaultPublicNavigationMetadata,
    openInNewTab: false,
    overviewLabel: "All",
    presentation: defaultPublicNavigationMetadata.presentation,
    toggleLabel: "Toggle"
  };
}

describe("hidden navigation branches", () => {
  it.each([
    [false, false, "off"],
    [true, false, "off"],
    [true, true, "off"]
  ] as const)(
    "keeps links usable with enhancement %s and expansion %s",
    (enhanced, open, expected) => {
      const tracked = { ...item("tracked"), tracking: { eventName: "view", eventParams: {} } };
      const markup = renderToStaticMarkup(
        <NavigationBranch
          desktop
          enhanced={enhanced}
          finePointer
          item={item("features", [item("basic"), tracked, item("nested", [item("leaf")])])}
          onCloseBranch={vi.fn()}
          onOpen={vi.fn()}
          onToggle={vi.fn()}
          openIds={new Set(open ? ["features", "nested"] : ["nested"])}
        />
      );
      expect(markup).toContain('href="/features" data-prefetch="off"');
      for (const slug of ["basic", "tracked", "nested", "leaf"]) {
        expect(markup).toContain(`href="/${slug}" data-prefetch="${expected}"`);
      }
    }
  );
});
