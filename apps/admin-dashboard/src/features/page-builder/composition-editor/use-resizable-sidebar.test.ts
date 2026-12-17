import { describe, expect, it } from "vitest";

import { sidebarWidthDeltaForKey } from "./use-resizable-sidebar";

describe("sidebarWidthDeltaForKey", () => {
  it("uses logical arrow direction for LTR and RTL sidebars", () => {
    expect(sidebarWidthDeltaForKey("ltr", "ArrowLeft", 16)).toBe(16);
    expect(sidebarWidthDeltaForKey("ltr", "ArrowRight", 16)).toBe(-16);
    expect(sidebarWidthDeltaForKey("rtl", "ArrowLeft", 16)).toBe(-16);
    expect(sidebarWidthDeltaForKey("rtl", "ArrowRight", 16)).toBe(16);
  });
});
