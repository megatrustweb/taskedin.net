import { defaultPublicHeaderConfig } from "@taskedin/shared-types-validation";
import { describe, expect, it, vi } from "vitest";
import type { NavigationItem } from "../../../lib/types";
import { newMenuItem, removeMenuItem, restoreMenuDraft } from "./header-menu-state";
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
      create: vi.fn(),
      remove: vi.fn(),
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

describe("Header menu membership", () => {
  const writer = () => ({
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    reorder: vi.fn(),
    saveHeader: vi.fn()
  });
  it("can add and discard a blank local item without writing to the API", async () => {
    const item = newMenuItem(baseline.navigation);
    const navigation = [...baseline.navigation, item];
    expect(validateHeader({ navigation })).toMatchObject({ id: item.id, language: "ar" });
    const removed = removeMenuItem(navigation, item);
    expect(removed).toEqual(baseline.navigation);
    const api = writer();
    await persistHeader(baseline, { ...baseline, navigation: removed }, api);
    expect(api.create).not.toHaveBeenCalled();
    expect(api.remove).not.toHaveBeenCalled();
    expect(restoreMenuDraft(navigation, baseline.navigation, new Map())).toEqual(navigation);
    expect(restoreMenuDraft([second], baseline.navigation, new Map())).toEqual([second]);
  });

  it("moves children into the removed parent's position before deleting it, preserving grandchild links", async () => {
    const child = { ...second, id: "child", parentId: first.id };
    const grandchild = { ...second, id: "nested", parentId: child.id };
    const source = { navigation: [first, child, grandchild, second] };
    const navigation = removeMenuItem(source.navigation, first);
    expect(navigation).toMatchObject([
      { id: "child", parentId: null, ordering: 0 },
      grandchild,
      second
    ]);
    const api = writer();
    api.update.mockResolvedValue({ ...child, parentId: null, version: 5, ordering: 2 });
    api.reorder.mockResolvedValue(navigation);
    const result = await persistHeader(source, { navigation }, api);
    expect(result.error).toBeNull();
    expect(api.update).toHaveBeenCalledBefore(api.remove);
    expect(api.remove).toHaveBeenCalledWith(first.id, first.version);
    expect(api.reorder).toHaveBeenCalledWith([
      { id: "child", expectedVersion: 5, ordering: 0 },
      { id: "about", expectedVersion: 4, ordering: 1 }
    ]);
    expect(result.accepted.navigation).toEqual(navigation);
  });

  it("resolves new parent IDs for children and never duplicates a successful create on retry", async () => {
    const parent = { ...first, id: "new-a", version: 0 };
    const child = { ...second, id: "new-b", parentId: "new-a", version: 0 };
    const api = writer();
    api.create
      .mockResolvedValueOnce(first)
      .mockRejectedValueOnce(new Error("busy"))
      .mockResolvedValueOnce({ ...second, parentId: first.id });
    const attempt = await persistHeader({ navigation: [] }, { navigation: [child, parent] }, api);
    expect(attempt.error).toBeInstanceOf(Error);
    expect(attempt.remaining.navigation[0]?.parentId).toBe(first.id);
    expect(attempt.createdIds.get(parent.id)).toBe(first.id);
    expect(api.create).toHaveBeenNthCalledWith(2, expect.objectContaining({ parentId: first.id }));
    const retry = await persistHeader(attempt.accepted, attempt.remaining, api);
    expect(retry.error).toBeNull();
    expect(api.create).toHaveBeenCalledTimes(3);
    expect(api.update).not.toHaveBeenCalled();
  });

  it("validates hex colors before submitting to branding", () => {
    expect(
      validateHeader({ ...baseline, header: { ...baseline.header, bannerBackgroundColor: "red" } })
    ).toMatchObject({ id: null, actions: false });
  });
});
