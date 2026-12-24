import { describe, expect, it, vi } from "vitest";
import type { Prisma } from "@taskedin/database/client";
import { arabicArticlePage, arabicTerms } from "./arabic-article-search.js";

const settings = { language: "ar", featuredLimit: 3, pageSize: 6, page: 1 } as const;

describe("Arabic article search", () => {
  it("normalizes harakat, tatweel, repeated words and punctuation before matching", () => {
    expect(arabicTerms("إِدَارَةُ المَــهام، إدارة  ٢٠٢٦")).toEqual(["إدارة", "المهام", "٢٠٢٦"]);
    expect(arabicTerms("خطّة\nالعمل")).toEqual(["خطة", "العمل"]);
  });
  it("cannot accidentally match the entire library with punctuation", async () => {
    const db = { $queryRaw: vi.fn() };
    expect(await arabicArticlePage(db, { ...settings, q: "٪ _% ُ " }, [])).toEqual({
      ids: [],
      total: 0
    });
    expect(db.$queryRaw).not.toHaveBeenCalled();
  });
  it("binds filters, terms and reachability without fetching raw body data", async () => {
    const expected = { ids: ["article-one"], total: 13 };
    const db = { $queryRaw: vi.fn().mockResolvedValue([expected]) };
    const result = await arabicArticlePage(
      db,
      { ...settings, q: "فريق  العمل", category: "اجتماعات", tag: "تعاون", page: 3 },
      ["reachable"]
    );
    expect(result).toEqual(expected);
    const statement = db.$queryRaw.mock.calls[0]![0] as Prisma.Sql;
    expect(statement.values).toEqual(
      expect.arrayContaining(["اجتماعات", "تعاون", ["فريق", "العمل"], ["reachable"]])
    );
    expect(statement.sql).not.toMatch(/فريق|العمل|تعاون|اجتماعات|reachable/);
    expect(statement.sql).toContain("w.status = 'ACTIVE'");
    expect(statement.sql).toContain("b.status='PUBLISHED'");
    expect(statement.sql).not.toContain("contentEn");
  });
});
