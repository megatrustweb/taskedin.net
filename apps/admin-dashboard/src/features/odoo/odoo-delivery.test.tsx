import type { OdooLogView, OdooSettingsInput } from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminI18nContext } from "../../i18n/admin-i18n-provider";
import { createAdminTranslator } from "../../i18n/translator";
import { CampaignChoices } from "./campaign-settings";
import { DeliverySettings } from "./delivery-settings";
import { eligibleForVerification, OdooLogsTable } from "./odoo-logs-table";
import { createTrialIntent } from "./trial-intent";

const form: OdooSettingsInput = {
  enabled: false,
  version: 1,
  routes: ["popup_lead"],
  mapping: { phoneField: "phone", includeCity: false, includeCountry: true, includeCompany: true }
};
const log: OdooLogView = {
  id: "sync-id",
  formSubmissionId: null,
  popupLeadSubmissionId: "private-submission",
  targetObject: "CRM_LEAD",
  status: "SUCCESS",
  version: 2,
  attemptCount: 1,
  simulation: false,
  live: true,
  needsReview: false,
  canVerify: true,
  canRetry: false,
  lastError: null,
  retryAt: null,
  externalRecordId: "4123",
  updatedAt: "2026-12-18T06:45:00Z",
  verifiedAt: "2026-12-18T06:43:00Z",
  repeatCount: 3,
  lastRepeatAt: "2026-12-18T07:10:00Z"
};
afterEach(() => vi.unstubAllGlobals());

describe("CRM trial safeguards", () => {
  it("retains only a UUID per staff member and version across ambiguous responses", () => {
    const records = new Map<string, string>();
    vi.stubGlobal("window", {
      sessionStorage: {
        getItem: (key: string) => records.get(key),
        setItem: (key: string, value: string) => records.set(key, value),
        removeItem: (key: string) => records.delete(key)
      }
    });
    const original = createTrialIntent("staff", 3);
    const id = original.reference();
    expect(id).toMatch(/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/);
    expect([...records.values()]).toEqual([id]);
    const resumed = createTrialIntent("staff", 3);
    expect(resumed.reference()).toBe(id);
    expect(createTrialIntent("staff", 4).reference()).not.toBe(id);
    expect(createTrialIntent("other", 3).reference()).not.toBe(id);
    resumed.complete();
    expect(resumed.reference()).not.toBe(id);
  });

  it("retains an intent in memory when browser storage is denied", () => {
    vi.stubGlobal("window", {
      get sessionStorage() {
        throw new Error("Storage unavailable");
      }
    });
    const intent = createTrialIntent("staff", 3);
    const id = intent.reference();
    expect(intent.reference()).toBe(id);
    intent.complete();
    expect(intent.reference()).not.toBe(id);
  });

  it("limits rechecks to successful or uncertain records the server can verify", () => {
    expect(eligibleForVerification(log)).toBe(true);
    expect(eligibleForVerification({ ...log, status: "FAILED", needsReview: true })).toBe(true);
    expect(eligibleForVerification({ ...log, status: "FAILED" })).toBe(false);
    expect(eligibleForVerification({ ...log, simulation: true })).toBe(false);
    expect(eligibleForVerification({ ...log, live: false })).toBe(false);
    expect(eligibleForVerification({ ...log, canVerify: false })).toBe(false);
  });
});

describe.each(["ar", "en"] as const)("Odoo delivery controls in %s", (locale) => {
  const translator = createAdminTranslator(locale);
  const { t } = translator;
  const render = (node: React.ReactNode) =>
    renderToStaticMarkup(
      <AdminI18nContext.Provider value={{ ...translator, setLocale: vi.fn() }}>
        {node}
      </AdminI18nContext.Provider>
    );
  const fields = { form, disabled: true, onChange: vi.fn() };
  it("presents suppression and repeat defaults while preserving explicit zero and server overrides", () => {
    const html = render(<DeliverySettings {...fields} />);
    expect(html).toContain('value="5"');
    expect(html).toContain('value="24"');
    expect(html).toContain(t("odoo.delivery.default"));
    expect(html.match(/disabled=""/g)).toHaveLength(4);
    const zero = render(
      <DeliverySettings
        {...fields}
        form={{ ...form, dedupeMinutes: 0, repeatHours: 0, maxAttempts: 8, backoffMs: 1800 }}
      />
    );
    expect(zero.match(/value="0"/g)).toHaveLength(2);
    expect(zero).toContain('value="8"');
    expect(zero).toContain('value="1800"');
  });
  it("requires an explicit campaign and preserves a missing selection for review", () => {
    expect(render(<CampaignChoices {...fields} campaigns={[]} />)).toContain(
      t("odoo.campaigns.required")
    );
    const ids = Array.from({ length: 100 }, (_, index) => String(index));
    const campaigns = [{ id: "extra", name: "<untrusted>" }];
    const html = render(
      <CampaignChoices
        {...fields}
        disabled={false}
        campaigns={campaigns}
        form={{ ...form, popupCampaignIds: ids }}
      />
    );
    expect(html).toContain(t("odoo.campaigns.missing"));
    expect(html).toContain(t("odoo.campaigns.limit"));
    expect(html).toContain('disabled=""');
    expect(html).toContain("&lt;untrusted&gt;");
  });
  it("separates verification and retry, shows repeats and redacts submission identifiers", () => {
    const table = (onVerify?: () => void) =>
      render(
        <OdooLogsTable
          result={{
            items: [log],
            page: 1,
            total: 1,
            totalPages: 1,
            pageSize: 20,
            counts: { SUCCESS: 1, PENDING: 0, FAILED: 0, RETRYING: 0 }
          }}
          failedOnly={false}
          onPageChange={vi.fn()}
          onPageSizeChange={vi.fn()}
          retryingId={null}
          onRetry={vi.fn()}
          onVerify={onVerify}
        />
      );
    const html = table(vi.fn());
    expect(html).toContain(t("odoo.logs.actions.verify"));
    expect(table()).not.toContain(t("odoo.logs.actions.verify"));
    expect(html).not.toContain(t("odoo.logs.actions.retry"));
    expect(html).toContain(t("odoo.logs.verified"));
    expect(html).toContain(t("odoo.logs.repeats"));
    expect(html).toContain("4123");
    expect(html).toContain(log.lastRepeatAt);
    expect(html).not.toContain("private-submission");
  });
});
