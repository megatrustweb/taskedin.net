import { describe, expect, it } from "vitest";

import {
  tableActionItemAttributes,
  tableActionLinkProps,
  tableActionMenuDismissesOnKey,
  tableActionScrollClosesMenu,
  resolveTableActionMenuLeft
} from "./table-actions-menu";

describe("tableActionLinkProps", () => {
  it("adds safe new-tab attributes only when requested", () => {
    expect(tableActionLinkProps(true)).toEqual({
      target: "_blank",
      rel: "noopener noreferrer"
    });
    expect(tableActionLinkProps(false)).toEqual({});
  });
});

describe("tableActionScrollClosesMenu", () => {
  it("ignores internal text-control scrolling without ignoring layout scrolling", () => {
    expect(tableActionScrollClosesMenu({ tagName: "INPUT" })).toBe(false);
    expect(tableActionScrollClosesMenu({ tagName: "TEXTAREA" })).toBe(false);
    expect(tableActionScrollClosesMenu({ tagName: "DIV" })).toBe(true);
    expect(tableActionScrollClosesMenu(null)).toBe(true);
  });
});

describe("tableActionItemAttributes", () => {
  it("exposes compact menu styling hooks for neutral, danger, and disabled items", () => {
    expect(tableActionItemAttributes({ tone: "neutral" })).toEqual({
      className: "table-actions-menu__item",
      "data-disabled": undefined,
      "data-tone": "neutral"
    });
    expect(tableActionItemAttributes({ disabled: true, tone: "danger" })).toEqual({
      className: "table-actions-menu__item table-actions-menu__item--danger",
      "data-disabled": "true",
      "data-tone": "danger"
    });
  });
});

describe("tableActionMenuDismissesOnKey", () => {
  it("dismisses on Escape so the trigger can regain focus", () => {
    expect(tableActionMenuDismissesOnKey("Escape")).toBe(true);
    expect(tableActionMenuDismissesOnKey("Enter")).toBe(false);
  });
});

describe("resolveTableActionMenuLeft", () => {
  it("aligns the menu to the trigger's logical end in both directions", () => {
    const trigger = { left: 240, right: 280 };
    expect(resolveTableActionMenuLeft(trigger, 160, 800, "ltr")).toBe(120);
    expect(resolveTableActionMenuLeft(trigger, 160, 800, "rtl")).toBe(240);
  });

  it("keeps the menu inside the viewport", () => {
    expect(resolveTableActionMenuLeft({ left: 2, right: 42 }, 160, 300, "ltr")).toBe(8);
    expect(resolveTableActionMenuLeft({ left: 250, right: 290 }, 160, 300, "rtl")).toBe(132);
  });
});
