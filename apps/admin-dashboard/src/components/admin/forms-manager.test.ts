import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  filterRequestsByStatus,
  requestTypeLabel,
  requestTypeValidationKey
} from "./forms-manager";

describe("Forms managers", () => {
  it("filters service requests by the stable workflow status", () => {
    const items = [
      { id: "new", status: "NEW" as const },
      { id: "progress", status: "IN_PROGRESS" as const },
      { id: "resolved", status: "RESOLVED" as const }
    ];

    expect(filterRequestsByStatus(items, "ALL")).toHaveLength(3);
    expect(filterRequestsByStatus(items, "IN_PROGRESS").map((item) => item.id)).toEqual([
      "progress"
    ]);
  });

  it("prefers the active locale for independently authored request-type labels", () => {
    const type = { labelAr: "استشارة", labelEn: "Consultation" };
    expect(requestTypeLabel(type, "ar")).toBe("استشارة");
    expect(requestTypeLabel(type, "en")).toBe("Consultation");
    expect(requestTypeLabel({ labelAr: "", labelEn: "Support" }, "ar")).toBe("Support");
  });

  it("validates bilingual request-type identity and non-negative ordering", () => {
    expect(requestTypeValidationKey({ key: "", labelAr: "", labelEn: "", ordering: "0" })).toBe(
      "forms.requestTypes.validation.identity"
    );
    expect(
      requestTypeValidationKey({
        key: "support",
        labelAr: "الدعم",
        labelEn: "Support",
        ordering: "-1"
      })
    ).toBe("forms.requestTypes.validation.ordering");
    expect(
      requestTypeValidationKey({
        key: "support",
        labelAr: "الدعم",
        labelEn: "Support",
        ordering: "2"
      })
    ).toBeNull();
  });

  it("localizes request UI and isolates PII and technical identifiers", () => {
    const source = readFileSync(new URL("./forms-manager.tsx", import.meta.url), "utf8");
    expect(source).toContain("useAdminI18n");
    expect(source).toContain("localizeAdminError");
    expect(source).toContain("BidiIsolate");
    expect(source).toContain("forms.requests.filters.status");
    expect(source).not.toContain("Phone TBD");
    expect(source).not.toContain("loadError instanceof Error ? loadError.message");
  });

  it("routes request details to the localized detail manager", () => {
    const source = readFileSync(
      new URL("../../app/(protected)/forms/requests/[id]/page.tsx", import.meta.url),
      "utf8"
    );
    expect(source).toContain("RequestDetailManager");
    expect(source).toContain("params: Promise<{ id: string }>");
  });
});
