import { defaultPublicHeaderConfig } from "@taskedin/shared-types-validation";
import { describe, expect, it, vi } from "vitest";
import type { NavigationItem } from "../../../lib/types";
import { persistHeader, replaceItem, validateHeader } from "./header-state";
const first: NavigationItem = {
  id: "main",
  pageId: "a",
  url: "/features",
  version: 4,
  labelAr: "المميزات",
  labelEn: "Features",
  visibleInAr: true,
  visibleInEn: true,
  ordering: 0,
  parentId: null,
  metadata: { version: 1, presentation: "megaMenu", columns: 2 }
};
const second = { ...first, id: "about", pageId: "b", ordering: 1 };
const baseline = { navigation: [first, second], header: defaultPublicHeaderConfig };
describe("Main header drafts", () => {
  it("rejects missing translations, unsafe destinations and invalid presentation", () => {
    for (const change of [
      { labelEn: " " },
      { url: "javascript:alert(1)" },
      { metadata: { columns: 7 } },
      { pageId: null, url: null }
    ]) {
      expect(validateHeader({ navigation: [{ ...first, ...change }] })).toMatchObject({
        id: first.id
      });
    }
    expect(validateHeader(baseline)).toBeNull();
  });
  it("appends reparented links to the new group without changing the baseline", () => {
    const moved = replaceItem(baseline.navigation, { ...second, parentId: first.id });
    expect(moved[1]).toMatchObject({ parentId: first.id, ordering: 0 });
    expect(second.parentId).toBeNull();
  });
  it("reorders a full sibling set using the latest version and retries only rejected edits", async () => {
    const edited = { ...first, labelEn: "Explore", ordering: 1 };
    const next = {
      navigation: [edited, { ...second, ordering: 0 }],
      header: { ...defaultPublicHeaderConfig, bannerText: { en: "Welcome", ar: "أهلاً" } }
    };
    const writer = {
      update: vi.fn().mockResolvedValue({ ...edited, ordering: 0, version: 5 }),
      reorder: vi.fn().mockResolvedValue([
        { ...edited, version: 6 },
        { ...second, ordering: 0, version: 5 }
      ]),
      saveHeader: vi.fn().mockRejectedValueOnce(new Error("stale")).mockResolvedValueOnce(undefined)
    };
    const result = await persistHeader(baseline, next, writer);
    expect(writer.update).toHaveBeenCalledWith(
      "main",
      expect.objectContaining({ url: "/features", expectedVersion: 4 })
    );
    expect(writer.reorder).toHaveBeenCalledWith([
      { id: "about", expectedVersion: 4, ordering: 0 },
      { id: "main", expectedVersion: 5, ordering: 1 }
    ]);
    expect(result.error).toBeInstanceOf(Error);
    expect(result.remaining.header).toEqual(next.header);
    const retry = await persistHeader(result.accepted, result.remaining, writer);
    expect(retry.error).toBeNull();
    expect(writer.update).toHaveBeenCalledTimes(1);
    expect(writer.reorder).toHaveBeenCalledTimes(1);
    expect(writer.saveHeader).toHaveBeenCalledTimes(2);
  });
});
