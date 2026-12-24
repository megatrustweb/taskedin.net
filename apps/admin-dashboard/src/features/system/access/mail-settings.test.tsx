import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminI18nContext } from "../../../i18n/admin-i18n-provider";
import { createAdminTranslator } from "../../../i18n/translator";
import { MailSettings } from "./mail-settings";
import { SmtpPanel } from "./smtp-provider";
import type * as Shared from "./shared";

const { staff, read } = vi.hoisted(() => ({
  staff: { permissions: [] as string[] },
  read: vi.fn()
}));
vi.mock("../../../lib/auth-context", () => ({ useAuth: () => ({ staff }) }));
vi.mock("./shared", async (original) => ({
  ...(await original<typeof Shared>()),
  useRead: read
}));

const provider = {
  version: 3,
  managed: true,
  ready: true,
  blocked: false,
  choices: [{ host: "smtp.example.test", capture: false }],
  settings: {
    host: "smtp.example.test",
    port: 587,
    tls: "starttls",
    sender: "sender@example.test",
    username: "test-user",
    hasPassword: true
  }
};
const overview = {
  providerVersion: 3,
  mode: "smtp" as const,
  from: provider.settings.sender,
  policy: { enabled: true, version: 0, senderName: null, replyTo: null }
};

describe.each(["ar", "en"] as const)("SMTP controls in %s", (locale) => {
  const i18n = createAdminTranslator(locale);
  const { t } = i18n;
  const render = (editing = false) =>
    renderToStaticMarkup(
      <AdminI18nContext.Provider value={{ ...i18n, setLocale: vi.fn() }}>
        {editing ? (
          <SmtpPanel editing onEdit={vi.fn()} refresh={vi.fn()} />
        ) : (
          <MailSettings data={overview} refresh={vi.fn()} />
        )}
      </AdminI18nContext.Provider>
    );
  beforeEach(() => {
    staff.permissions = [
      "system.read",
      "system.write",
      "system.email.configure",
      "system.email.test"
    ];
    read.mockReset().mockReturnValue({ value: provider });
  });
  it("does not fetch provider metadata without dedicated permissions", () => {
    staff.permissions = ["system.read", "system.write"];
    const html = render();
    expect(read).not.toHaveBeenCalled();
    expect(html).not.toContain(t("system.smtp.provider"));
    expect(html).not.toContain(t("system.access.test"));
    expect(html).not.toContain(provider.settings.username);
  });
  it("isolates the approved hostname and exposes only password presence", () => {
    const html = render();
    expect(html).toContain(t("system.smtp.saved"));
    expect(html).toContain(t("system.access.test"));
    expect(html).toContain(t("system.smtp.restore"));
    expect(html).toContain('<bdi dir="ltr">smtp.example.test</bdi>');
    expect(html).not.toContain('type="password"');
  });
  it("presents approved choices and waits until confirmation for any password", () => {
    const html = render(true);
    expect(html).toContain(t("system.smtp.keep"));
    expect(html).toContain(t("system.smtp.starttls"));
    expect(html).toContain(t("system.smtp.tls"));
    expect(html).toContain('value="smtp.example.test"');
    expect(html).not.toContain('name="smtpSecret"');
  });
  it("explains unavailable settings without offering a write", () => {
    read.mockReturnValue({ value: { ...provider, blocked: true, ready: false, settings: null } });
    const html = render();
    expect(html).toContain(t("system.smtp.unavailable"));
    expect(html).toContain(t("system.smtp.blocked"));
    expect(html).not.toContain(t("system.smtp.restore"));
    expect(html).not.toContain(t("system.smtp.edit"));
  });
  it("keeps credentials out of local capture", () => {
    read.mockReturnValue({
      value: { ...provider, settings: null, choices: [{ host: "127.0.0.1", capture: true }] }
    });
    const html = render(true);
    expect(html).toContain(t("system.access.captureNotice"));
    expect(html).not.toContain(t("system.smtp.username"));
    expect(html).not.toContain(t("system.smtp.auth"));
  });
});
