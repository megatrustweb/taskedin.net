import {
  Inject,
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException
} from "@nestjs/common";
import { rejectedByServer, retryableMessage } from "./retry-policy.js";
import type { SystemEmailLog } from "@taskedin/database/client";
import type { AuditService } from "../audit/audit.service.js";
import { createTransport } from "nodemailer";
import { SmtpProvider } from "./smtp-provider.js";
import { pinSmtpHost } from "./smtp-endpoints.js";
import { PrismaService } from "../database/prisma.service.js";
import {
  defaults,
  eventPermission,
  renderMessage,
  validateCopy,
  type MailEvent,
  type NotificationEvent
} from "./mail-templates.js";
import type { PasswordResetMailInput } from "../auth/password-reset-mailer.js";

const destinations = {
  CONTACT: "/forms/requests",
  QUOTE: "/pricing/quote-requests",
  POPUP: "/popups/leads",
  INTEGRATION: "/forms/odoo",
  SECURITY: "/system/security"
};
@Injectable()
export class SystemMailer {
  private readonly logger = new Logger(SystemMailer.name);
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(SmtpProvider) private readonly provider: SmtpProvider
  ) {}
  async policy() {
    return (
      (await this.db.systemEmailPolicy.findUnique({
        where: { id: "default" },
        select: { enabled: true, version: true, senderName: true, replyTo: true }
      })) ?? {
        enabled: true,
        version: 0,
        senderName: null,
        replyTo: null
      }
    );
  }
  async available() {
    const { mode, policy } = await this.status();
    return mode !== "disabled" && policy.enabled;
  }
  async status() {
    const [{ config, version }, policy] = await Promise.all([
      this.provider.runtime(),
      this.policy()
    ]);
    return {
      mode:
        config.transport === "disabled"
          ? "disabled"
          : config.transportOptions.ignoreTLS
            ? "capture"
            : "smtp",
      from: config.transport === "smtp" ? config.sender : null,
      providerVersion: version,
      policy
    };
  }
  private async template(event: MailEvent) {
    return (await this.db.systemEmailTemplate.findUnique({ where: { event } })) ?? defaults(event);
  }
  async sendReset(input: PasswordResetMailInput) {
    await this.account("RESET", input);
  }
  async account(event: "RESET" | "INVITE", input: PasswordResetMailInput) {
    const template = await this.template(event);
    validateCopy(event, template);
    await this.send(event, template.language, input.to, (origin) => {
      const url = new URL("/reset-password", origin);
      url.hash = new URLSearchParams({ token: input.token }).toString();
      return renderMessage(template, template.language, url.href, input.ttlMinutes);
    });
  }
  async test(
    to: string,
    language: string,
    expected: { providerVersion: number; policyVersion: number }
  ) {
    const copy =
      language === "ar"
        ? { subject: "اختبار بريد تاسكدين", text: "تم اختبار إعدادات إرسال البريد الإلكتروني." }
        : {
            subject: "Taskedin mail test",
            text: "This message tests your outgoing mail settings."
          };
    return this.send("TEST", language, to, () => copy, { expected });
  }
  private async send(
    event: MailEvent | "TEST",
    language: string,
    to: string,
    render: (origin: string) => { subject: string; text: string },
    {
      recipientStaffId,
      retry,
      expected
    }: {
      recipientStaffId?: string;
      retry?: { previous: SystemEmailLog; actorId: string; audit: AuditService };
      expected?: { providerVersion: number; policyVersion: number };
    } = {}
  ) {
    const [{ config: cfg, managed, version }, policy] = await Promise.all([
      this.provider.runtime(),
      this.policy()
    ]);
    if (
      expected &&
      (expected.providerVersion !== version || expected.policyVersion !== policy.version)
    )
      throw new ConflictException("Email settings changed. Reload before testing.");
    const data = { event, language, recipient: to.slice(0, 1) + "***@***" };
    if (cfg.transport === "disabled" || !policy.enabled)
      throw new ServiceUnavailableException("Mail is disabled.");
    const content = render(cfg.adminSiteUrl);
    const initial = {
      ...data,
      status: "PENDING",
      ...(recipientStaffId ? { recipientStaffId } : {})
    };
    const pending = retry
      ? await this.db.$transaction(async (tx) => {
          const prior = retry.previous;
          const claimed = await tx.systemEmailLog.updateMany({
            where: {
              id: prior.id,
              retriedAt: null,
              attempt: prior.attempt,
              status: "FAILED",
              reason: "SMTP_REJECTED"
            },
            data: { retriedAt: new Date() }
          });
          if (!claimed.count) throw new ConflictException("Retry already requested.");
          const next = await tx.systemEmailLog.create({
            data: { ...initial, retryOf: prior.id, attempt: prior.attempt + 1 }
          });
          await retry.audit.write(
            {
              actorId: retry.actorId,
              action: "system.email.retry",
              entityId: next.id,
              entityType: "SystemEmailLog",
              metadata: { attempt: next.attempt }
            },
            tx
          );
          return next;
        })
      : await this.db.systemEmailLog.create({ data: initial });
    const status = cfg.transportOptions.ignoreTLS ? "CAPTURED" : "ACCEPTED";
    try {
      const options = managed ? await pinSmtpHost(cfg.transportOptions) : cfg.transportOptions;
      const smtp = createTransport(options);
      try {
        const info = await smtp.sendMail({
          from: { address: cfg.sender, name: policy.senderName ?? "Taskedin" },
          replyTo: policy.replyTo ?? undefined,
          to: { address: to, name: "" },
          ...content
        });
        if (!info.accepted?.length) throw new Error("Recipient rejected");
      } finally {
        smtp.close();
      }
    } catch (error) {
      await this.db.systemEmailLog.update({
        where: { id: pending.id },
        data: { status: "FAILED", reason: rejectedByServer(error) ? "SMTP_REJECTED" : "SMTP_ERROR" }
      });
      throw new ServiceUnavailableException("Mail delivery could not be confirmed.");
    }
    await this.db.systemEmailLog.update({ where: { id: pending.id }, data: { status } });
    return { status };
  }
  passwordChanged(staffId: string) {
    void this.sendPasswordNotice(staffId).catch(() =>
      this.logger.warn({ code: "SYSTEM_NOTIFICATION_FAILED", event: "PASSWORD_CHANGED" })
    );
  }
  private async sendPasswordNotice(staffId: string) {
    if (!(await this.available())) return;
    const staff = await this.db.staffUser.findFirst({
      where: { id: staffId, status: "ACTIVE" },
      select: { email: true }
    });
    if (!staff) return;
    const template = await this.template("PASSWORD_CHANGED");
    validateCopy("PASSWORD_CHANGED", template);
    await this.send("PASSWORD_CHANGED", template.language, staff.email, (origin) =>
      renderMessage(template, template.language, new URL("/profile", origin).href)
    );
  }
  async retry(id: string, actorId: string, audit: AuditService) {
    const denied = () => new ConflictException("This email cannot be retried.");
    const previous = await this.db.systemEmailLog.findUnique({ where: { id } });
    if (!previous || !retryableMessage(previous)) throw denied();
    const event = previous.event;
    const template = await this.template(event);
    if (!template.enabled || !template.recipients.includes(previous.recipientStaffId))
      throw denied();
    validateCopy(event, template);
    const staff = await this.db.staffUser.findFirst({
      where: {
        id: previous.recipientStaffId,
        status: "ACTIVE",
        role: { permissions: { some: { permission: { key: eventPermission(event) } } } }
      },
      select: { email: true }
    });
    if (!staff) throw denied();
    const render = (origin: string) =>
      renderMessage(template, template.language, new URL(destinations[event], origin).href);
    return this.send(event, template.language, staff.email, render, {
      recipientStaffId: previous.recipientStaffId,
      retry: {
        previous,
        actorId,
        audit
      }
    });
  }
  notify(event: NotificationEvent) {
    void this.dispatch(event).catch(() =>
      this.logger.warn({ code: "SYSTEM_NOTIFICATION_FAILED", event })
    );
  }
  private async dispatch(event: NotificationEvent) {
    const template = await this.template(event);
    if (!template.enabled || !template.recipients.length || !(await this.available())) return;
    validateCopy(event, template);
    const permission = eventPermission(event);
    const staff = await this.db.staffUser.findMany({
      where: {
        id: { in: template.recipients },
        status: "ACTIVE",
        role: { permissions: { some: { permission: { key: permission } } } }
      },
      select: { email: true, id: true },
      take: 10
    });
    const render = (origin: string) =>
      renderMessage(template, template.language, new URL(destinations[event], origin).href);
    for (const person of staff)
      await this.send(event, template.language, person.email, render, {
        recipientStaffId: person.id
      }).catch(() => this.logger.warn({ code: "SYSTEM_NOTIFICATION_DELIVERY_FAILED", event }));
  }
}
