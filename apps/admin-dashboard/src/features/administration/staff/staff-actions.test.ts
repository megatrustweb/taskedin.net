import { describe, expect, it } from "vitest";

import { canEditStaff, getStaffLifecycleActions } from "./staff-actions";

describe("Staff lifecycle actions", () => {
  it("offers transitions valid for the current status", () => {
    expect(getStaffLifecycleActions("ACTIVE", false, true)).toEqual(["disable", "archive"]);
    expect(getStaffLifecycleActions("DISABLED", false, true)).toEqual(["enable", "archive"]);
    expect(getStaffLifecycleActions("ARCHIVED", false, true)).toEqual(["restore"]);
  });

  it("allows archiving pending invitations without enabling passwordless accounts", () => {
    expect(getStaffLifecycleActions("DISABLED", false, true, true)).toEqual(["archive"]);
    expect(getStaffLifecycleActions("DISABLED", false, false, true)).toEqual([]);
  });

  it("suppresses every lifecycle action for self or read-only viewers", () => {
    expect(getStaffLifecycleActions("ACTIVE", true, true)).toEqual([]);
    expect(getStaffLifecycleActions("ACTIVE", false, false)).toEqual([]);
  });

  it("keeps archived staff read-only even for staff managers", () => {
    expect(canEditStaff("ACTIVE", true)).toBe(true);
    expect(canEditStaff("DISABLED", true)).toBe(true);
    expect(canEditStaff("ARCHIVED", true)).toBe(false);
    expect(canEditStaff("ACTIVE", false)).toBe(false);
  });
});
