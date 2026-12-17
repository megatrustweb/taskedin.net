import { describe, expect, it } from "vitest";
import type { RequestType } from "../../lib/types";
import {
  activationLock,
  initialFilters,
  requestTypeConflict,
  requestTypeFieldErrors,
  requestTypePayload,
  requestTypeRows
} from "./request-type-state";

const support: RequestType = {
  id: "1",
  key: "technical_support",
  labelAr: "الدعم",
  labelEn: "Support",
  ordering: 2,
  isActive: true
};
const demo: RequestType = {
  id: "2",
  key: "demo_request",
  labelAr: "عرض توضيحي",
  labelEn: "Demo",
  ordering: 12,
  isActive: false
};
const quote: RequestType = {
  id: "3",
  key: "pricing_quote",
  labelAr: "التسعير",
  labelEn: "Pricing",
  ordering: 10,
  isActive: true
};
const items = [demo, quote, support];
const ascending = { columnId: "ordering", direction: "ascending" } as const;
const valid = { key: "other_inquiry", labelAr: "استفسار", labelEn: "Inquiry", ordering: "0" };

describe("Request type list", () => {
  it("combines status and cross-language name or key searches", () => {
    const filtered = (query: string, status: string) =>
      requestTypeRows(items, { query, status }, ascending, "ar");
    expect(filtered("  TECHNICAL  ", "active")).toEqual([support]);
    expect(filtered("demo", "active")).toEqual([]);
    expect(filtered("توضيحي", "inactive")).toEqual([demo]);
    expect(filtered("PRICING", "")).toEqual([quote]);
  });

  it("sorts numbers naturally and uses the dashboard language for names without mutating input", () => {
    expect(requestTypeRows(items, initialFilters, ascending, "ar")).toEqual([support, quote, demo]);
    const sort = { ...ascending, columnId: "name" };
    expect(requestTypeRows(items, initialFilters, sort, "en")).toEqual([demo, quote, support]);
    expect(requestTypeRows(items, initialFilters, sort, "ar")).toEqual([quote, support, demo]);
    expect(
      requestTypeRows(items, initialFilters, { ...sort, direction: "descending" }, "en")
    ).toEqual([support, quote, demo]);
    expect(items).toEqual([demo, quote, support]);
  });

  it("protects reserved pricing and the last active public option even while filtering", () => {
    expect(activationLock(quote, items)).toBe("forms.requestTypes.protected.pricing");
    expect(activationLock(support, items)).toBe("forms.requestTypes.protected.last");
    expect(activationLock(support, [...items, { ...demo, isActive: true }])).toBeNull();
    expect(activationLock(demo, items)).toBeNull();
  });
});

describe("Request type editor", () => {
  it("requires both names, rejects invalid or duplicate keys, and preserves the current key on edit", () => {
    const validate = (patch: Partial<typeof valid>, editing = false) =>
      requestTypeFieldErrors({ ...valid, ...patch }, items, editing);
    expect(validate({})).toEqual({});
    expect(validate({ labelAr: "  ", labelEn: "" })).toHaveProperty("labelAr");
    expect(validate({ labelEn: " ".repeat(8) })).toHaveProperty("labelEn");
    expect(validate({ labelAr: "س".repeat(161) })).toHaveProperty("labelAr");
    for (const key of ["", "A", "-key", "a b", "س", "x".repeat(81)]) {
      expect(validate({ key })).toHaveProperty("key");
    }
    expect(validate({ key: " demo_request " }).key).toBe("forms.requestTypes.validation.duplicate");
    expect(validate({ key: demo.key }, true)).toEqual({});
  });

  it.each(["", "-1", "1.2", "1e2", "2147483648"])(
    "rejects invalid display order '%s'",
    (ordering) => {
      expect(requestTypeFieldErrors({ ...valid, ordering }, items, false)).toHaveProperty(
        "ordering"
      );
    }
  );

  it("sends only the accepted create fields with numeric order", () => {
    const input = { ...valid, labelEn: " Inquiry ", isActive: false, id: "ignore" };
    expect(requestTypePayload(input)).toEqual({ ...valid, ordering: 0 });
  });

  it("translates known conflicts and ignores server-provided message text", () => {
    expect(requestTypeConflict({ code: "REQUEST_TYPE_STALE" })).toBe(
      "forms.requestTypes.errors.stale"
    );
    expect(requestTypeConflict({ code: "REQUEST_TYPE_LINKED" })).toBe(
      "forms.requestTypes.errors.linked"
    );
    expect(requestTypeConflict({ code: "other", message: "internal" })).toBeNull();
    expect(requestTypeConflict(null)).toBeNull();
  });
});
