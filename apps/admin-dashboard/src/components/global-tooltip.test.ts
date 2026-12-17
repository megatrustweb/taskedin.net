import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import * as tooltipModule from "./global-tooltip";

type TooltipInteraction = "activate" | "blur" | "escape" | "hover-enter" | "hover-leave";
type TooltipInteractionReducer = (open: boolean, interaction: TooltipInteraction) => boolean;

describe("GlobalTooltip interactions", () => {
  it("closes an open tooltip when its trigger is activated", () => {
    const reduceTooltipInteraction = (
      tooltipModule as typeof tooltipModule & {
        reduceTooltipInteraction?: TooltipInteractionReducer;
      }
    ).reduceTooltipInteraction;

    expect(reduceTooltipInteraction).toBeTypeOf("function");
    expect(reduceTooltipInteraction?.(true, "activate")).toBe(false);
    expect(reduceTooltipInteraction?.(false, "hover-enter")).toBe(true);
    expect(reduceTooltipInteraction?.(true, "hover-leave")).toBe(false);
  });

  it("preserves its trigger wrapper while tooltip rendering is disabled", () => {
    const markup = renderToStaticMarkup(
      createElement(tooltipModule.GlobalTooltip, {
        children: createElement("button", { type: "button" }, "Theme"),
        content: "Appearance",
        disabled: true
      })
    );

    expect(markup).toContain('class="admin-global-tooltip-trigger"');
    expect(markup).toContain('<button type="button">Theme</button>');
  });
});
