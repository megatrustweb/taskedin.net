import { describe, expect, it } from "vitest";
import { isPublicWidgetKey, publicWidgetKeys } from "./widget-registry";

describe("public widget registry", () => {
  it("registers all public CMS widget keys", () => {
    expect(publicWidgetKeys).toHaveLength(27);
    expect(publicWidgetKeys).toContain("feature_guide");
    expect(publicWidgetKeys).toContain("service_request_form");
    expect(publicWidgetKeys).toContain("policy_rich_text");
    expect(publicWidgetKeys).toContain("status_message");
  });

  it("rejects unknown widget keys", () => {
    expect(isPublicWidgetKey("hero")).toBe(true);
    expect(isPublicWidgetKey("internal_only")).toBe(false);
  });
});
