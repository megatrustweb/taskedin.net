import { describe, expect, it } from "vitest";

import {
  createEmptyIntegrationItem,
  moveIntegrationItem,
  readIntegrationItems,
  writeIntegrationItems
} from "./integration-items-editor-state";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";

const value: WidgetEditorValue = {
  config: { preserved: true },
  contentAr: {
    integrations: [
      { iconKey: "cloud", id: "cloud", mediaId: "media-cloud", title: "السحابة" },
      { iconKey: "calendar", id: "calendar", title: "التقويمات" }
    ],
    preservedAr: "يبقى"
  },
  contentEn: {
    integrations: [
      { iconKey: "calendar", id: "calendar", mediaId: "media-calendar", title: "Calendars" },
      {
        advancedFlag: true,
        iconKey: "cloud",
        id: "cloud",
        mediaId: "media-cloud",
        title: "Cloud storage"
      }
    ],
    preservedEn: "stays"
  },
  status: "ACTIVE"
};

describe("integration items editor state", () => {
  it("preserves whitespace between keystrokes in both languages", () => {
    const items = readIntegrationItems(value);
    const copy = { ar: "نص عربي ", en: "Two words " };
    items[0]!.title = copy;
    const roundTrip = readIntegrationItems(writeIntegrationItems(value, items));
    expect(roundTrip[0]!.title).toEqual(copy);
  });
  it("pairs localized titles by stable ID and allowlists shared icon/media values", () => {
    expect(readIntegrationItems(value)).toEqual([
      {
        iconKey: "calendar",
        id: "calendar",
        mediaId: "media-calendar",
        preserved: {
          ar: expect.objectContaining({ id: "calendar", title: "التقويمات" }),
          en: expect.objectContaining({ id: "calendar", title: "Calendars" })
        },
        title: { ar: "التقويمات", en: "Calendars" }
      },
      {
        iconKey: "cloud",
        id: "cloud",
        mediaId: "media-cloud",
        preserved: {
          ar: expect.objectContaining({ id: "cloud", title: "السحابة" }),
          en: expect.objectContaining({ advancedFlag: true, id: "cloud" })
        },
        title: { ar: "السحابة", en: "Cloud storage" }
      }
    ]);
  });

  it("writes synchronized shared fields without dropping unrelated values", () => {
    const items = readIntegrationItems(value);
    const next = writeIntegrationItems(value, [items[1]!, items[0]!]);

    expect(next.config).toEqual({ preserved: true });
    expect(next.contentAr.preservedAr).toBe("يبقى");
    expect(next.contentEn.preservedEn).toBe("stays");
    expect(next.contentAr.integrations).toEqual([
      expect.objectContaining({ iconKey: "cloud", id: "cloud", mediaId: "media-cloud" }),
      expect.objectContaining({
        iconKey: "calendar",
        id: "calendar",
        mediaId: "media-calendar"
      })
    ]);
    expect(next.contentEn.integrations).toEqual([
      expect.objectContaining({ advancedFlag: true, id: "cloud" }),
      expect.objectContaining({ id: "calendar", title: "Calendars" })
    ]);
  });

  it("shares a gallery fallback while keeping the selected media and existing fields", () => {
    const items = readIntegrationItems(value);
    items[1]!.iconKey = "rocket";
    const changed = writeIntegrationItems(value, moveIntegrationItem(items, 1, 0));
    expect(readIntegrationItems(changed)[0]).toMatchObject({
      iconKey: "rocket",
      id: "cloud",
      mediaId: "media-cloud",
      title: { ar: "السحابة", en: "Cloud storage" }
    });
    expect(changed.contentEn.integrations).toMatchObject([
      { iconKey: "rocket", advancedFlag: true },
      {}
    ]);
    expect(changed.contentAr.integrations).toMatchObject([{ iconKey: "rocket" }, {}]);
  });

  it("creates an empty item and bounds reordering", () => {
    expect(createEmptyIntegrationItem("integration-new")).toEqual({
      iconKey: "plug",
      id: "integration-new",
      mediaId: "",
      preserved: { ar: {}, en: {} },
      title: { ar: "", en: "" }
    });
    const items = readIntegrationItems(value);
    expect(moveIntegrationItem(items, 0, 1).map(({ id }) => id)).toEqual(["cloud", "calendar"]);
    expect(moveIntegrationItem(items, -1, 1)).toEqual(items);
  });
});
