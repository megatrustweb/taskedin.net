import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";

import { CompositionSnapshotService } from "./composition-snapshot.service.js";

describe("CompositionSnapshotService", () => {
  const service = new CompositionSnapshotService();

  it("retires orb image bindings on new Device Hero copies without changing the source", () => {
    const live = {
      presentation: { preset: "homeHeroV2" },
      desktopMediaId: "desktop",
      sectionBackground: { decorations: [] }
    };
    const config = { ...live, leftOrbMediaId: "old-left", rightOrbMediaId: "old-right" };
    const data = service.fromTemplateSection({
      blockDefinitionId: "hero",
      config,
      contentEn: {},
      contentAr: {}
    });
    expect(data.config).toEqual(live);
    expect(config.rightOrbMediaId).toBe("old-right");
  });

  it("copies block defaults without sharing nested JSON references", () => {
    const block = {
      id: "block_1",
      status: "ACTIVE",
      defaultContentAr: { cards: [{ title: "العنوان" }] },
      defaultContentEn: { cards: [{ title: "Title" }] },
      defaultConfig: { presentation: { preset: "default" } }
    };

    const result = service.fromBlock(block);
    result.contentEn.cards[0].title = "Changed";
    result.config.presentation.preset = "changed";

    expect(block.defaultContentEn.cards[0]?.title).toBe("Title");
    expect(block.defaultConfig.presentation.preset).toBe("default");
  });

  it("copies a template section without sharing nested JSON references", () => {
    const section = {
      blockDefinitionId: "block_1",
      contentAr: { title: "العنوان" },
      contentEn: { title: "Title" },
      config: { nested: { tone: "brand" } }
    };

    const result = service.fromTemplateSection(section);
    result.contentEn.title = "Changed";
    result.config.nested.tone = "changed";

    expect(section.contentEn.title).toBe("Title");
    expect(section.config.nested.tone).toBe("brand");
  });

  it("rejects inactive Blocks before they can be added", () => {
    expect(() =>
      service.fromBlock({
        id: "block_1",
        status: "ARCHIVED",
        defaultContentAr: {},
        defaultContentEn: {},
        defaultConfig: null
      })
    ).toThrow(BadRequestException);
  });
});
