import {
  Inject,
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  type OnModuleDestroy
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { rejectedByServer, retryableMessage } from "./retry-policy.js";
import type { SystemEmailLog } from "@taskedin/database/client";
import type { AuditService } from "../audit/audit.service.js";
import { createTransport } from "nodemailer";
import { buildMailConfig } from "../config/mail.config.js";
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

export function mailRuntime(config: ConfigService) {
  const names = [
    "APP_ENV",
    "ADMIN_SITE_URL",
    "MAIL_TRANSPORT",
    "SMTP_FROM",
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_TLS_MODE",
    "SMTP_USERNAME",
    "SMTP_PASSWORD"
  ];
  return buildMailConfig(Object.fromEntries(names.map((key) => [key, config.get(key)])));
}
const destinations = {
  CONTACT: "/forms/requests",
  QUOTE: "/pricing/quote-requests",
  POPUP: "/popups/leads",
  INTEGRATION: "/odoo/logs",
  SECURITY: "/system/security"
};
@Injectable()
export class SystemMailer implements OnModuleDestroy {
  private readonly logger = new Logger(SystemMailer.name);
  private readonly settings;
  private readonly smtp;
  readonly mode;
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(ConfigService) config: ConfigService
  ) {
    const cfg = mailRuntime(config);
    this.settings = cfg;
    this.smtp = cfg.transport === "smtp" ? createTransport(cfg.transportOptions) : null;
    this.mode =
      cfg.transport === "disabled"
        ? "disabled"
        : cfg.transportOptions.ignoreTLS
          ? "capture"
          : "smtp";
  }
  onModuleDestroy() {
    this.smtp?.close();
  }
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
    return this.mode !== "disabled" && (await this.policy()).enabled;
  }
  async status() {
    return {
      mode: this.mode,
      from: this.settings.transport === "smtp" ? this.settings.sender : null,
      policy: await this.policy()
    };
  }
  private async template(event: MailEvent) {
    return (await this.db.systemEmailTemplate.findUnique({ where: { event } })) ?? defaults(event);
  }
  async sendReset(input: PasswordResetMailInput) {
    await this.account("RESET", input);
  }
  async account(event: "RESET" | "INVITE", input: PasswordResetMailInput) {
    if (this.settings.transport !== "smtp")
      throw new ServiceUnavailableException("Mail is disabled.");
    const template = await this.template(event);
    validateCopy(event, template);
    const url = new URL("/reset-password", this.settings.adminSiteUrl);
    url.hash = new URLSearchParams({ token: input.token }).toString();
    await this.send(
      event,
      template.language,
      input.to,
      renderMessage(template, template.language, url.href, input.ttlMinutes)
    );
  }
  async test(to: string, language: string) {
    const copy =
      language === "ar"
        ? { subject: "اختبار بريد تاسكدين", text: "تم اختبار إعدادات إرسال البريد الإلكتروني." }
        : {
            subject: "Taskedin mail test",
            text: "This message tests your outgoing mail settings."
          };
    return this.send("TEST", language, to, copy);
  }
  private async send(
    event: MailEvent | "TEST",
    language: string,
    to: string,
    content: { subject: string; text: string },
    recipientStaffId?: string,
    retry?: { previous: SystemEmailLog; actorId: string; audit: AuditService }
  ) {
    const cfg = this.settings;
    const policy = await this.policy();
    const data = { event, language, recipient: to.slice(0, 1) + "***@***" };
    if (cfg.transport === "disabled" || !this.smtp || !policy.enabled)
      throw new ServiceUnavailableException("Mail is disabled.");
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
    const status = this.mode === "capture" ? "CAPTURED" : "ACCEPTED";
    try {
      const info = await this.smtp.sendMail({
        from: { address: cfg.sender, name: policy.senderName ?? "Taskedin" },
        replyTo: policy.replyTo ?? undefined,
        to: { address: to, name: "" },
        ...content
      });
      if (!info.accepted?.length) throw new Error("Recipient rejected");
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
    if (this.settings.transport !== "smtp" || !(await this.available())) return;
    const staff = await this.db.staffUser.findFirst({
      where: { id: staffId, status: "ACTIVE" },
      select: { email: true }
    });
    if (!staff) return;
    const template = await this.template("PASSWORD_CHANGED");
    validateCopy("PASSWORD_CHANGED", template);
    const link = new URL("/profile", this.settings.adminSiteUrl).href;
    await this.send(
      "PASSWORD_CHANGED",
      template.language,
      staff.email,
      renderMessage(template, template.language, link)
    );
  }
  async retry(id: string, actorId: string, audit: AuditService) {
    const denied = () => new ConflictException("This email cannot be retried.");
    const previous = await this.db.systemEmailLog.findUnique({ where: { id } });
    if (!previous || !retryableMessage(previous) || this.settings.transport !== "smtp")
      throw denied();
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
    const content = renderMessage(
      template,
      template.language,
      new URL(destinations[event], this.settings.adminSiteUrl).href
    );
    return this.send(event, template.language, staff.email, content, previous.recipientStaffId, {
      previous,
      actorId,
      audit
    });
  }
  notify(event: NotificationEvent) {
    void this.dispatch(event).catch(() =>
      this.logger.warn({ code: "SYSTEM_NOTIFICATION_FAILED", event })
    );
  }
  private async dispatch(event: NotificationEvent) {
    if (this.settings.transport !== "smtp") return;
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
    const link = new URL(destinations[event], this.settings.adminSiteUrl).href;
    const content = renderMessage(template, template.language, link);
    for (const person of staff)
      await this.send(event, template.language, person.email, content, person.id).catch(() =>
        this.logger.warn({ code: "SYSTEM_NOTIFICATION_DELIVERY_FAILED", event })
      );
  }
}
