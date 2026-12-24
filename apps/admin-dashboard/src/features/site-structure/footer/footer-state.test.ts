import { describe, expect, it } from "vitest";
import {
  footerFormat,
  readFooterPath,
  writeFooterPath,
  moveFooterRow,
  footerEditorRowKey
} from "./footer-state";
import type { JsonObject } from "../../../lib/types";

describe("footer authoring preserves the selected document and stable identities", () => {
  it("preserves a legacy row's editor identity through typing without serializing that identity", () => {
    const source: Record<"ar" | "en", JsonObject> = {
      ar: { links: [{ label: "قديم", url: "/" }] },
      en: {}
    };
    const row = readFooterPath(source.ar, ["links", 0]) as JsonObject;
    const key = footerEditorRowKey(row);
    const next = writeFooterPath(source, "ar", ["links", 0, "label"], "جديد");
    expect(footerEditorRowKey(readFooterPath(next.ar, ["links", 0]) as JsonObject)).toBe(key);
    expect(JSON.stringify(next)).not.toContain(key);
    const replacement = { label: "جديد", navigationItemId: "home" };
    const switched = writeFooterPath(next, "ar", ["links", 0], replacement);
    expect(footerEditorRowKey(readFooterPath(switched.ar, ["links", 0]) as JsonObject)).toBe(key);
    expect(JSON.stringify(switched)).not.toContain(key);
  });
  it("reads structured and retained legacy policy formats without converting either", () => {
    expect(footerFormat({ version: 1, navigationGroups: [] })).toBe("structured");
    expect(
      footerFormat({ placement: "policy", links: [{ label: "Privacy", url: "/privacy-policy" }] })
    ).toBe("legacy");
    expect(footerFormat({ html: "<p>Retained</p>", custom: true })).toBe("retained");
    expect(footerFormat({})).toBe("legacy");
    expect(footerFormat({ links: ["retained unknown row"] })).toBe("retained");
  });
  it("changes only the authored locale and keeps unrelated nested values", () => {
    const source: Record<"ar" | "en", JsonObject> = {
      ar: {
        version: 1,
        brandDescription: { ar: "عربي", en: "retained inner English" },
        navigationGroups: []
      },
      en: { links: [{ label: "Privacy", url: "/privacy-policy" }], placement: "policy" }
    };
    const next = writeFooterPath(source, "ar", ["brandDescription", "ar"], "عربي جديد");
    expect(next.en).toBe(source.en);
    expect(readFooterPath(next.ar, ["brandDescription", "en"])).toBe("retained inner English");
    expect(readFooterPath(source.ar, ["brandDescription", "ar"])).toBe("عربي");
    expect(readFooterPath(next.ar, ["brandDescription", "ar"])).toBe("عربي جديد");
  });
  it("reorders a selected collection without recreating identities or dropping extension data", () => {
    const rows = [
      { id: "first", label: "A", retained: 17 },
      { id: "second", label: "B" }
    ];
    const moved = moveFooterRow(rows, 1, -1);
    expect(moved.map((row) => row.id)).toEqual(["second", "first"]);
    expect(moved[1]).toBe(rows[0]);
    expect(rows[0]?.id).toBe("first");
  });
});
