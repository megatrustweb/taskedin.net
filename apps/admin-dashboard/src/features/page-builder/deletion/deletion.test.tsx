import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { DeletionOptions } from "./deletion-options";
import {
  deletionRequest,
  validatesReview,
  type DeletionChoice,
  type DeletionReview
} from "./model";

const post = {
  kind: "blog",
  id: "post",
  pageId: "p",
  titleEn: "Scheduling",
  titleAr: "الجدولة",
  status: "SCHEDULED"
};
const reference = { kind: "footer", id: "menu", titleEn: "Company", titleAr: "الشركة" };
const target = { kind: "blogTag", id: "tag" } as const;
const tag: DeletionReview = {
  ...target,
  token: "version",
  canDelete: true,
  canCascade: true,
  assigned: [post],
  blockers: [],
  cascadeBlockers: []
};
const options = [{ value: "other", label: "Tasks", detail: "المهام" }];
const acknowledged = { acknowledged: true };

describe("Deletion review", () => {
  it("accepts only complete server reviews for the current selection", () => {
    expect(validatesReview(target, tag)).toBe(true);
    for (const change of [
      { id: "another" },
      { kind: "page" },
      { token: " " },
      { canDelete: undefined },
      { canCascade: null },
      { assigned: [{}] },
      { blockers: null },
      { cascadeBlockers: null }
    ]) {
      expect(validatesReview(target, { ...tag, ...change } as DeletionReview)).toBe(false);
    }
  });
  it("requires explicit acknowledgement for unlinked content and rejects page cascades", () => {
    for (const kind of ["page", "featureCategory", "blogCategory", "blogTag"] as const) {
      const review = { ...tag, kind, assigned: [] };
      expect(deletionRequest(review, {}, options)).toBeUndefined();
      expect(deletionRequest(review, acknowledged, options)).toEqual({
        ...target,
        kind,
        token: "version",
        mode: "delete"
      });
      expect(
        deletionRequest(review, { ...acknowledged, mode: "cascade" }, options)
      ).toBeUndefined();
    }
  });
  it("never defaults to a destructive mode and requires a different valid destination to move", () => {
    expect(deletionRequest(tag, acknowledged, options)).toBeUndefined();
    for (const targetId of ["", tag.id, "unknown"]) {
      expect(
        deletionRequest(tag, { ...acknowledged, mode: "move", targetId }, options)
      ).toBeUndefined();
    }
    expect(
      deletionRequest(tag, { ...acknowledged, mode: "move", targetId: "other" }, options)
    ).toEqual({ ...target, token: "version", mode: "move", targetId: "other" });
  });
  it("honors role and reference blockers separately and does not include stale targets", () => {
    for (const mode of ["move", "unassign", "cascade"] as const) {
      const choice = { ...acknowledged, mode, targetId: "other" };
      expect(deletionRequest({ ...tag, blockers: [reference] }, choice, options)).toBeUndefined();
      expect(deletionRequest({ ...tag, canDelete: false }, choice, options)).toBeUndefined();
      expect(deletionRequest(tag, { ...choice, acknowledged: false }, options)).toBeUndefined();
    }
    for (const review of [
      { ...tag, canCascade: false },
      { ...tag, cascadeBlockers: [reference] }
    ]) {
      expect(
        deletionRequest(review, { ...acknowledged, mode: "unassign", targetId: "other" }, options)
      ).toEqual({ ...target, token: "version", mode: "unassign" });
      expect(
        deletionRequest(review, { ...acknowledged, mode: "cascade" }, options)
      ).toBeUndefined();
    }
    expect(deletionRequest(tag, { ...acknowledged, mode: "cascade" }, options)).toEqual({
      ...target,
      token: "version",
      mode: "cascade"
    });
  });
});

function markup(
  locale: "ar" | "en",
  review: DeletionReview,
  choice: DeletionChoice = {},
  canBrowse = true
) {
  return renderToStaticMarkup(
    <AdminI18nTestProvider locale={locale}>
      <DeletionOptions
        choice={choice}
        options={options}
        canBrowse={canBrowse}
        busy={false}
        onChange={vi.fn()}
        review={review}
      />
    </AdminI18nTestProvider>
  );
}
describe.each(["ar", "en"] as const)("Deletion controls (%s)", (locale) => {
  it("shows bilingual usage, a scheduled label and three unselected options", () => {
    const html = markup(locale, tag);
    expect(html).toContain(locale === "ar" ? "مستخدم في وجهة واحدة" : "Used in 1 destination");
    expect(html).toContain("الجدولة");
    expect(html).toContain("Scheduling");
    expect(html).toContain('href="/blogs/p"');
    expect(html).toContain(locale === "ar" ? "مجدول" : "Scheduled");
    expect(html.match(/type="radio"/gu)).toHaveLength(3);
    expect(html).not.toContain('type="checkbox"');
    expect(html).not.toContain('checked=""');
    expect(markup(locale, tag, {}, false)).not.toContain('href="/blogs/p"');
  });
  it("shows blocking destinations and hides forbidden actions", () => {
    const html = markup(locale, { ...tag, blockers: [reference] });
    expect(html).toContain("Company");
    expect(html).not.toContain('type="radio"');
    expect(html).not.toContain('type="checkbox"');
    const noPermission = markup(locale, { ...tag, canDelete: false });
    expect(noPermission).not.toContain('type="radio"');
    expect(noPermission).not.toContain('type="checkbox"');
  });
  it("requires the replacement before offering acknowledgement and explains cascade restrictions", () => {
    const move = markup(locale, tag, { mode: "move" });
    expect(move).toContain(locale === "ar" ? "الوسم البديل" : "Replacement tag");
    expect(move).not.toContain('type="checkbox"');
    expect(markup(locale, tag, { mode: "move", targetId: "other" })).toContain('type="checkbox"');
    const blocked = markup(locale, { ...tag, cascadeBlockers: [reference] });
    expect(blocked).toContain('data-disabled="true"');
    expect(blocked).toContain("الشركة");
    expect(markup(locale, tag, { mode: "cascade" })).toContain(
      locale === "ar" ? "جميع العناصر المرتبطة" : "assigned items"
    );
  });
});
