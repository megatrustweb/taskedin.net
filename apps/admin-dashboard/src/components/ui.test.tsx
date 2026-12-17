import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminI18nTestProvider } from "../i18n/test-utils";
import { ErrorState, Field, FilterSelectInput, LoadingState, PageHeading, TextInput } from "./ui";
import { PageBreadcrumbProvider } from "./shell/page-breadcrumb-context";

describe("PageHeading", () => {
  it("uses the shared page header with tooltip usage and a right-side action slot", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <PageBreadcrumbProvider
          breadcrumbs={[{ label: "Admin", href: "/dashboard" }, { label: "Products" }]}
        >
          <PageHeading
            actions={<button type="button">Create</button>}
            description="Manage the catalogue."
            title="Products"
          />
        </PageBreadcrumbProvider>
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('class="admin-page-heading"');
    expect(markup).toContain("Products");
    expect(markup).toContain("Products usage: Manage the catalogue.");
    expect(markup).toContain('aria-label="Page breadcrumb"');
    expect(markup).toContain('class="admin-page-heading__actions"');
    expect(markup).toContain('class="admin-page-heading__info" role="img"');
    expect(markup).not.toContain("<p>Manage the catalogue.</p>");
  });
});

describe("Field", () => {
  it("associates its visible label with the form control", () => {
    const labelProps = { htmlFor: "staff-email" };
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <Field {...labelProps} label="Staff email">
          <TextInput id="staff-email" type="email" />
        </Field>
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('<label for="staff-email">Staff email</label>');
    expect(markup).toContain('id="staff-email"');
  });

  it("automatically associates a direct shared form control with its visible label", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <Field label="Status">
          <FilterSelectInput>
            <option>Active</option>
          </FilterSelectInput>
        </Field>
      </AdminI18nTestProvider>
    );

    const controlId = markup.match(/<label for="([^"]+)">Status<\/label>/)?.[1];
    expect(controlId).toBeTruthy();
    expect(markup).toContain(`<select id="${controlId}">`);
  });

  it("localizes shared breadcrumb, help, and loading labels in Arabic", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <PageBreadcrumbProvider breadcrumbs={[{ label: "الإدارة" }, { label: "المنتجات" }]}>
          <PageHeading description="إدارة الكتالوج." title="المنتجات" />
        </PageBreadcrumbProvider>
        <Field hint="أدخل البريد الرسمي" label="البريد الإلكتروني">
          <TextInput type="email" />
        </Field>
        <LoadingState />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('aria-label="مسار الصفحة"');
    expect(markup).toContain('aria-label="استخدام المنتجات: إدارة الكتالوج."');
    expect(markup).toContain('aria-label="مساعدة بشأن البريد الإلكتروني: أدخل البريد الرسمي"');
    expect(markup).toContain('class="field-help" aria-haspopup="dialog"');
    expect(markup).toContain("جارٍ التحميل");
  });

  it("relocalizes stored validation feedback when the Admin locale changes", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <ErrorState message="Enter a stable key and both the Arabic and English plan names." />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("أدخل المفتاح الثابت واسم الباقة بالعربية والإنجليزية.");
    expect(markup).not.toContain("Enter a stable key and both the Arabic and English plan names.");
  });
});
