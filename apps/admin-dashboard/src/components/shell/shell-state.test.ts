import { describe, expect, it, vi } from "vitest";
import {
  SIDEBAR_COLLAPSE_STORAGE_KEY,
  createShellState,
  readCollapsedPreference,
  shellReducer,
  writeCollapsedPreference
} from "./shell-state";

describe("shell state", () => {
  it("opens only one expanded group", () => {
    const initial = createShellState("pages", false);
    const opened = shellReducer(initial, { type: "toggle_group", groupKey: "pricing" });
    expect(opened.openGroupKey).toBe("pricing");
    expect(
      shellReducer(opened, { type: "toggle_group", groupKey: "pricing" }).openGroupKey
    ).toBeNull();
  });

  it("uses flyouts instead of accordions in collapsed mode", () => {
    const collapsed = createShellState("pages", true);
    const opened = shellReducer(collapsed, { type: "toggle_group", groupKey: "pricing" });
    expect(opened).toMatchObject({ isCollapsed: true, flyoutGroupKey: "pricing" });
  });

  it("uses accordions in the mobile drawer even with a collapsed desktop preference", () => {
    const collapsedDrawer = { ...createShellState("pages", true), isMobileOpen: true };
    const opened = shellReducer(collapsedDrawer, { type: "toggle_group", groupKey: "pricing" });
    expect(opened).toMatchObject({
      isCollapsed: true,
      openGroupKey: "pricing",
      flyoutGroupKey: null
    });
  });

  it("closes overlays and reveals the active group after navigation", () => {
    const current = {
      ...createShellState("pages", false),
      isMobileOpen: true,
      isStaffMenuOpen: true,
      flyoutGroupKey: "pricing"
    };
    expect(
      shellReducer(current, { type: "route_changed", activeGroupKey: "system" })
    ).toMatchObject({
      openGroupKey: "system",
      flyoutGroupKey: null,
      isMobileOpen: false,
      isStaffMenuOpen: false
    });
  });

  it("dismisses transient layers without changing the accordion", () => {
    const current = {
      ...createShellState("pages", false),
      isMobileOpen: true,
      isStaffMenuOpen: true,
      flyoutGroupKey: "pricing"
    };
    expect(shellReducer(current, { type: "dismiss_layers" })).toMatchObject({
      openGroupKey: "pages",
      flyoutGroupKey: null,
      isMobileOpen: false,
      isStaffMenuOpen: false
    });
  });

  it("persists only valid boolean strings", () => {
    const storage = { getItem: vi.fn(() => "true"), setItem: vi.fn() };
    expect(readCollapsedPreference(storage)).toBe(true);
    storage.getItem.mockReturnValue("invalid");
    expect(readCollapsedPreference(storage)).toBeNull();
    writeCollapsedPreference(storage, false);
    expect(storage.setItem).toHaveBeenCalledWith(SIDEBAR_COLLAPSE_STORAGE_KEY, "false");
  });
});
