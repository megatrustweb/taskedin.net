import { permissionSelectionSchema } from "@taskedin/shared-types-validation";
import { describe, expect, it } from "vitest";
import { staffRolePresets } from "./editorial-roles.ts";

describe("Role presets", () => {
  it("uses six unique, complete and non-administrative authorizations", () => {
    expect(new Set(staffRolePresets.map((role) => role.key))).toHaveLength(6);
    for (const role of staffRolePresets) {
      expect(permissionSelectionSchema.parse(role.grants)).toEqual(role.grants);
      expect(
        role.grants.some(
          (key) =>
            key.endsWith(".delete") ||
            key.startsWith("system.") ||
            key.startsWith("staff.") ||
            key === "roles.write" ||
            key === "forms.export"
        )
      ).toBe(false);
    }
    const member = (key: string) => staffRolePresets.find((role) => role.key === key)?.grants;
    expect(member("page_author")).not.toContain("pages.publish");
    expect(member("customer_support")).not.toContain("forms.types.write");
    expect(member("campaign_manager")).not.toContain("popup_leads.read");
  });
});
