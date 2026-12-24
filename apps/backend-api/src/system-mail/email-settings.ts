import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { structureConflict, structureTransaction } from "../site-structure/structure-write.js";
import {
  accountEvent,
  defaults,
  events,
  validateCopy,
  eventPermission,
  type MailEvent
} from "./mail-templates.js";
import { SystemMailer } from "./system-mailer.js";
import { retryableMessage } from "./retry-policy.js";

type TemplateEdit = ReturnType<typeof defaults>;
type EmailEdit = { enabled: boolean; senderName: string; replyTo: string; version: number };
@Injectable()
export class EmailSettings {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(SystemMailer) private readonly mail: SystemMailer
  ) {}
  async overview() {
    return this.mail.status();
  }
  async templates() {
    const rows = await this.db.systemEmailTemplate.findMany({
      where: { event: { in: [...events] } }
    });
    return events.map((event) => rows.find((row) => row.event === event) ?? defaults(event));
  }
  async recipients() {
    const users = await this.db.staffUser.findMany({
      where: { status: "ACTIVE" },
      select: {
        id: true,
        displayName: true,
        role: {
          select: {
            permissions: {
              where: { permission: { key: { in: [...new Set(events.map(eventPermission))] } } },
              select: { permission: { select: { key: true } } }
            }
          }
        }
      },
      orderBy: { displayName: "asc" },
      take: 500
    });
    return users
      .filter((person) => person.role.permissions.length > 0)
      .map((person) => ({
        id: person.id,
        name: person.displayName,
        events: events.filter(
          (event) =>
            !accountEvent(event) &&
            person.role.permissions.some((p) => p.permission.key === eventPermission(event))
        )
      }));
  }
  async savePolicy(input: EmailEdit, actorId: string) {
    const { enabled, senderName, replyTo, version } = input;
    return structureTransaction(this.db, async (tx) => {
      await tx.systemEmailPolicy.upsert({
        where: { id: "default" },
        create: { id: "default", version: 0 },
        update: {}
      });
      const saved = await tx.systemEmailPolicy.updateMany({
        where: { id: "default", version },
        data: {
          enabled,
          senderName: senderName.trim() || null,
          replyTo: replyTo.trim() || null,
          version: { increment: 1 }
        }
      });
      if (!saved.count) structureConflict();
      await this.audit.write(
        {
          actorId,
          action: "system.email.update",
          entityType: "SystemEmailPolicy",
          entityId: "default",
          metadata: { version: version + 1, enabled }
        },
        tx
      );
      return { version: version + 1 };
    });
  }
  async saveTemplate(input: TemplateEdit, actorId: string) {
    const { event, version, subjectAr, subjectEn, bodyAr, bodyEn, enabled, language, recipients } =
      input;
    validateCopy(event, input);
    const fixed = accountEvent(event);
    if ((fixed && (!enabled || recipients.length)) || (!fixed && enabled && !recipients.length))
      throw new BadRequestException("Invalid notification recipients.");
    const values = { subjectAr, subjectEn, bodyAr, bodyEn, enabled, language, recipients };
    return structureTransaction(this.db, async (tx) => {
      if (recipients.length) {
        const permission = eventPermission(event);
        const count = await tx.staffUser.count({
          where: {
            id: { in: recipients },
            status: "ACTIVE",
            role: { permissions: { some: { permission: { key: permission } } } }
          }
        });
        if (count !== recipients.length) throw new BadRequestException("Recipient unavailable.");
      }
      await tx.systemEmailTemplate.upsert({
        where: { event },
        create: defaults(event),
        update: {}
      });
      const saved = await tx.systemEmailTemplate.updateMany({
        where: { event, version },
        data: { ...values, version: { increment: 1 } }
      });
      if (!saved.count) structureConflict();
      await this.audit.write(
        {
          actorId,
          action: "system.email.template",
          entityType: "SystemEmailTemplate",
          entityId: event,
          metadata: { version: version + 1, enabled }
        },
        tx
      );
      return { version: version + 1 };
    });
  }
  async test(
    actorId: string,
    to: string,
    language: string,
    providerVersion: number,
    policyVersion: number
  ) {
    await this.audit.write({
      actorId,
      entityId: actorId,
      entityType: "StaffUser",
      action: "system.email.test",
      metadata: { version: providerVersion }
    });
    return this.mail.test(to, language, { providerVersion, policyVersion });
  }
  retry(id: string, actorId: string) {
    return this.mail.retry(id, actorId, this.audit);
  }
  async logs(page: number, status?: string, event?: MailEvent | "TEST") {
    const where = { status, event };
    const [rows, total] = await this.db.$transaction([
      this.db.systemEmailLog.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * 25,
        take: 25
      }),
      this.db.systemEmailLog.count({ where })
    ]);
    const items = rows.map((row) => ({
      id: row.id,
      status: row.status,
      recipient: row.recipient,
      language: row.language,
      event: row.event,
      createdAt: row.createdAt,
      reason: row.reason,
      attempt: row.attempt,
      canRetry: retryableMessage(row)
    }));
    return { items, total, page, pageSize: 25, totalPages: Math.ceil(total / 25) };
  }
}
