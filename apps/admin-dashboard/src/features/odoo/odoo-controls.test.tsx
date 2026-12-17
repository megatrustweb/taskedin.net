import type { OdooLogPage, OdooLogView, OdooSettingsView } from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nContext } from "../../i18n/admin-i18n-provider";
import { createAdminTranslator } from "../../i18n/translator";
import { canSimulate } from "./odoo-settings-page";
import { MappingFields, OdooSummary, RoutingFields } from "./odoo-settings-fields";
import { eligibleForRetry, OdooLogsTable } from "./odoo-logs-table";

const saved: OdooSettingsView = {
  enabled: true,
  mode: "SIMULATION",
  version: 2,
  routes: ["sales_inquiry"],
  mapping: { phoneField: "mobile", includeCity: true, includeCompany: false, includeCountry: false }
};
const log: OdooLogView = {
  id: "log-example",
  formSubmissionId: "private-form-reference",
  status: "FAILED",
  targetObject: "CRM_LEAD",
  attemptCount: 3,
  version: 4,
  externalRecordId: null,
  retryAt: null,
  needsReview: false,
  canRetry: true,
  simulation: true,
  updatedAt: "2026-12-01T12:00:00Z",
  lastError: "ODOO_RATE_LIMITED"
};

describe("Odoo test controls", () => {
  it("permits only saved, enabled local simulations with configuration permission", () => {
    expect(canSimulate(saved, true, false)).toBe(true);
    expect(canSimulate(saved, false, false)).toBe(false);
    expect(canSimulate(saved, true, true)).toBe(false);
    expect(canSimulate({ ...saved, mode: "DISABLED" }, true, false)).toBe(false);
    expect(canSimulate({ ...saved, enabled: false }, true, false)).toBe(false);
    expect(canSimulate({ ...saved, routes: [] }, true, false)).toBe(false);
  });

  it("allows retry only for eligible, unresolved test records", () => {
    expect(eligibleForRetry(log)).toBe(true);
    expect(eligibleForRetry({ ...log, canRetry: false })).toBe(false);
    expect(eligibleForRetry({ ...log, status: "PENDING" })).toBe(false);
    expect(eligibleForRetry({ ...log, needsReview: true })).toBe(false);
    expect(eligibleForRetry({ ...log, simulation: false })).toBe(false);
    expect(eligibleForRetry({ ...log, externalRecordId: "SIM-1", status: "SUCCESS" })).toBe(false);
  });

  it.each(["ar", "en"] as const)("renders bounded routing and field controls in %s", (locale) => {
    const i18n = createAdminTranslator(locale);
    const fields = { form: saved, disabled: true, onChange: vi.fn() };
    const markup = renderToStaticMarkup(
      <AdminI18nContext.Provider value={{ ...i18n, setLocale: vi.fn() }}>
        <OdooSummary saved={{ ...saved, mode: "DISABLED" }} />
        <RoutingFields {...fields} available={false} />
        <MappingFields {...fields} />
      </AdminI18nContext.Provider>
    );
    expect(markup).toContain(i18n.t("odoo.settings.disabledHint"));
    expect(markup).toContain(i18n.t("odoo.settings.route.general_inquiry"));
    expect(markup).toContain(i18n.t("odoo.mapping.includeCountry"));
    expect(markup).toContain("<fieldset class=");
    expect(markup).toContain('disabled=""');
    expect(markup).toContain('value="mobile" selected=""');
    expect(markup).toContain("contact_name");
    expect(markup).toContain("email_from");
    expect(markup).not.toMatch(/type="(text|password|url)"|x_taskedin_reference/);
  });

  it("hides personal fields, arbitrary diagnostics and retry when permission is absent", () => {
    const result: OdooLogPage = {
      page: 1,
      pageSize: 20,
      total: 3,
      totalPages: 1,
      counts: { PENDING: 0, FAILED: 3, SUCCESS: 0, RETRYING: 0 },
      items: [
        log,
        { ...log, id: "cannot-retry", lastError: "untrusted-debug", needsReview: true },
        { ...log, id: "previous", simulation: false }
      ]
    };
    const props = {
      result,
      failedOnly: true,
      retryingId: null,
      onPageChange: vi.fn(),
      onPageSizeChange: vi.fn()
    };
    const view = renderToStaticMarkup(<OdooLogsTable {...props} />);
    expect(view).toContain("Too many requests");
    expect(view).toContain("Needs review before retry");
    expect(view).not.toMatch(/untrusted-debug|private-form-reference|aria-label="Retry /);
    const retry = renderToStaticMarkup(<OdooLogsTable {...props} onRetry={vi.fn()} />);
    expect(retry).toContain('aria-label="Retry log-example"');
    expect(retry).not.toMatch(/aria-label="Retry (cannot-retry|previous)"/);
  });
});
