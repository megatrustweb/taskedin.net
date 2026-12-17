import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { TableRowActions } from "./table-row-actions";

describe("TableRowActions", () => {
  it("renders Edit before the More actions control", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <TableRowActions
          edit={{ href: "/records/record-1", label: "Edit Record" }}
          items={[]}
          moreLabel="More actions for Record"
        />
      </AdminI18nTestProvider>
    );

    const edit = markup.indexOf('aria-label="Edit Record"');
    const more = markup.indexOf('aria-label="More actions for Record"');

    expect(edit).toBeGreaterThan(-1);
    expect(more).toBeGreaterThan(edit);
  });

  it("omits Edit when a table record is read-only", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <TableRowActions items={[]} moreLabel="More actions for Record" />
      </AdminI18nTestProvider>
    );

    expect(markup).not.toContain("Edit Record");
    expect(markup).toContain('aria-label="More actions for Record"');
  });

  it("provides localized default action labels in Arabic", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <TableRowActions edit={{ href: "/records/record-1" }} items={[]} />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain('aria-label="تعديل"');
    expect(markup).toContain('aria-label="مزيد من الإجراءات"');
  });
});
