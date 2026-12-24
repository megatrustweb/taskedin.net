import { describe, expect, it, vi } from "vitest";
import { PublicReadCacheService } from "../common/cache/public-read-cache.service.js";
import { DisabledCaptchaVerifier } from "./captcha/captcha-verifier.js";
import { PublicService } from "./public.service.js";

const labels = { labelAr: "الوقت", labelEn: "Time" };
const cell = { kind: "included" };
const secret = { kind: "text", ar: "", en: "PRIVATE" };
const row = {
  id: "row",
  ...labels,
  cells: { live: cell, unselected: secret, removed: secret, draft: secret }
};
const group = { id: "group", ...labels, moduleId: "time", rows: [row] };
const sectionBackground = { version: 1, fill: { type: "solid", color: "#71509c" } };
const config = {
  selectedPlanIds: ["live", "draft", "removed"],
  comparisonColumns: {
    live: { ...labels, ctaEn: "Start" },
    unselected: { ctaEn: "PRIVATE" },
    draft: { labelEn: "PRIVATE" },
    removed: { labelEn: "PRIVATE" }
  },
  comparisonGroups: [
    { ...group, rows: [row, { ...row, id: "hidden", hidden: true, labelEn: "PRIVATE" }] },
    { ...group, id: "second", hidden: true, labelEn: "PRIVATE", moduleId: "hidden" },
    { ...group, id: "third", labelEn: "PRIVATE", moduleId: "retired" },
    { ...group, id: "fourth", labelEn: "PRIVATE", rows: [{ ...row, hidden: true }] }
  ],
  sectionBackground
};

function widget(config: unknown, key = "comparison_table") {
  return { widgetDefinition: { key }, config };
}

function fixture(...input: ReturnType<typeof widget>[]) {
  const widgets = input.map((item, index) => ({ ...item, id: String(index) }));
  const empty = { findMany: vi.fn().mockResolvedValue([]) };
  const prisma = {
    siteSettings: { findUnique: vi.fn().mockResolvedValue({ defaultLanguage: "AR" }) },
    brandingSettings: { findUnique: vi.fn().mockResolvedValue(null) },
    externalLink: empty,
    navigationItem: empty,
    footerSection: empty,
    mediaFile: empty,
    page: { ...empty, findFirst: vi.fn().mockResolvedValue({ id: "page", widgets }) },
    pricingPlan: {
      findMany: vi.fn().mockResolvedValue([
        { id: "live", key: "starter" },
        { id: "unselected", key: "plus" }
      ])
    },
    pricingModule: { findMany: vi.fn().mockResolvedValue([{ id: "time" }]) }
  };
  const service = new PublicService(
    prisma as never,
    {} as never,
    { resolveForPage: vi.fn().mockResolvedValue([]) } as never,
    new PublicReadCacheService(),
    new DisabledCaptchaVerifier()
  );
  return { service, prisma };
}

describe("Public comparison block projection", () => {
  it.each(["page", "not-found"])(
    "filters hidden and unavailable data before returning a %s",
    async (kind) => {
      const original = structuredClone(config);
      const { service, prisma } = fixture(widget(config), widget(config));
      const { page } =
        kind === "page" ? await service.pageByPath("/") : await service.notFoundPage();
      expect(JSON.stringify(page)).not.toContain("PRIVATE");
      expect(config).toEqual(original);
      expect(page.widgets[0]?.config).toEqual({
        selectedPlanIds: ["live"],
        comparisonColumns: { live: { ...labels, ctaEn: "Start" } },
        comparisonGroups: [{ ...group, rows: [{ ...row, cells: { live: cell } }] }],
        sectionBackground
      });
      expect(page.widgets[1]?.config).toEqual(page.widgets[0]?.config);
      expect(prisma.pricingPlan.findMany).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ where: { status: "PUBLISHED" }, take: 5 })
      );
      expect(prisma.pricingModule.findMany).toHaveBeenCalledExactlyOnceWith({
        where: { id: { in: ["time", "retired"] } },
        select: { id: true }
      });
    }
  );

  it("preserves the fifth plan's comparison column and cells in the chosen order", async () => {
    const selectedPlanIds = ["custom", "free", "team", "business", "pro"];
    const visible = { custom: cell, free: cell };
    const { service, prisma } = fixture(
      widget({
        selectedPlanIds,
        comparisonGroups: [{ ...group, rows: [{ ...row, cells: { ...visible, draft: secret } }] }],
        comparisonColumns: { custom: { ...labels, ctaEn: "Request a quote" } }
      })
    );
    prisma.pricingPlan.findMany.mockResolvedValue(
      ["free", "team", "business", "pro", "custom"].map((id) => ({ id, key: id }))
    );
    const { page } = await service.pageByPath("/");
    expect(page.widgets[0]?.config).toEqual({
      selectedPlanIds,
      comparisonGroups: [{ ...group, rows: [{ ...row, cells: visible }] }],
      comparisonColumns: { custom: { ...labels, ctaEn: "Request a quote" } }
    });
  });

  it("does not restore automatic selection or legacy rows after the last selected plan disappears", async () => {
    const { service } = fixture(
      widget({ ...config, selectedPlanIds: ["removed"] }),
      widget({ selectedPlanIds: ["draft"] })
    );
    const { page } = await service.pageByPath("/");
    for (const item of page.widgets) {
      expect(item.config).toMatchObject({ comparisonGroups: [] });
      expect(JSON.stringify(item.config)).not.toMatch(/PRIVATE|draft|removed/);
    }
  });

  it("retains legacy comparison and other block configs without extra catalog requests", async () => {
    const selection = { selectedPlanIds: ["removed"] };
    const { service, prisma } = fixture(
      widget({ sectionBackground }),
      widget(selection, "pricing_plans"),
      widget(selection, "pricing_teaser"),
      widget(null, "hero")
    );
    const { page } = await service.pageByPath("/");
    expect(page.widgets.map((item) => item.config)).toEqual([
      { sectionBackground },
      selection,
      selection,
      null
    ]);
    expect(prisma.pricingPlan.findMany).not.toHaveBeenCalled();
    expect(prisma.pricingModule.findMany).not.toHaveBeenCalled();
  });

  it("retains manual headings, suppresses disabled CTA data and skips module reads", async () => {
    const manual = { id: "manual", ...labels, rows: [row] };
    const { service, prisma } = fixture(
      widget({
        selectedPlanIds: ["starter"],
        comparisonGroups: [manual],
        comparisonColumns: { live: { ...labels, showAction: false, ctaEn: "PRIVATE" } }
      })
    );
    const { page } = await service.pageByPath("/");
    expect(page.widgets[0]?.config).toEqual({
      selectedPlanIds: ["live"],
      comparisonGroups: [{ ...manual, rows: [{ ...row, cells: { live: cell } }] }],
      comparisonColumns: { live: { ...labels, showAction: false } }
    });
    expect(prisma.pricingModule.findMany).not.toHaveBeenCalled();
  });

  it("clears malformed persisted comparison data without publishing arbitrary cells", async () => {
    const { service } = fixture(widget({ ...config, comparisonGroups: [{ raw: "PRIVATE" }] }));
    const { page } = await service.pageByPath("/");
    expect(page.widgets[0]?.config).toMatchObject({ comparisonGroups: [], comparisonColumns: {} });
    expect(JSON.stringify(page)).not.toContain("PRIVATE");
  });
});
