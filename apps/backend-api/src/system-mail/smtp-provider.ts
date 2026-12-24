import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  ServiceUnavailableException
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { z } from "zod";
import { AuditService } from "../audit/audit.service.js";
import { buildMailConfig, type MailConfig } from "../config/mail.config.js";
import { PrismaService } from "../database/prisma.service.js";
import { sealProfile, openProfile, profileKeyReady } from "@taskedin/database/profile-encryption";
import { structureTransaction } from "../site-structure/structure-write.js";
import { smtpEndpoints } from "./smtp-endpoints.js";

const profile = z.strictObject({
  host: z.string().min(1).max(253),
  port: z.number().int().min(1).max(65535),
  tls: z.enum(["tls", "starttls", "capture"]),
  sender: z.email().max(254),
  username: z
    .string()
    .max(254)
    .regex(/^[^\p{Cc}]*$/u)
    .trim(),
  secret: z
    .string()
    .max(1024)
    .regex(/^[^\p{Cc}]*$/u)
});
type Profile = z.infer<typeof profile>;
type Row = { version: number; sealed: string | null };
const where = { id: "smtp" };
const invalid = () => new BadRequestException("Check SMTP provider settings.");
const unavailable = () => new ServiceUnavailableException("SMTP settings unavailable.");
const conflict = () => new ConflictException("Email settings changed. Reload before saving.");

function read(row: Row) {
  if (row.sealed === null) return null;
  return profile.parse(openProfile("smtp", row.version, row.sealed));
}

function prepare(settings: unknown, previous: Profile | null) {
  const parsed = profile.safeParse(settings);
  if (!parsed.success) throw invalid();
  const next = parsed.data;
  if (
    next.username &&
    !next.secret &&
    previous?.username === next.username &&
    previous.host === next.host &&
    previous.port === next.port &&
    previous.tls === next.tls
  ) {
    next.secret = previous.secret;
  }
  if (Boolean(next.username) !== Boolean(next.secret) || (next.secret && !next.secret.trim()))
    throw invalid();
  return next;
}

function projection(data: Profile | null) {
  if (!data) return null;
  const { host, port, tls, sender, username, secret } = data;
  return { host, port, tls, sender, username, hasPassword: Boolean(secret) };
}

export type Delivery = { version: number; managed: boolean; config: MailConfig };

@Injectable()
export class SmtpProvider {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  private choices() {
    return smtpEndpoints(
      this.config.get<string>("SMTP_ALLOWED_HOSTS") ?? "",
      this.config.get<string>("APP_ENV") ?? "production"
    );
  }

  private configuration(value: Profile | null) {
    if (!value) {
      const keys = [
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
      return buildMailConfig(Object.fromEntries(keys.map((key) => [key, this.config.get(key)])));
    }
    const selected = this.choices().find((option) => option.host === value.host);
    if (
      !selected ||
      (selected.capture
        ? value.tls !== "capture" || value.port !== 1025 || value.username || value.secret
        : value.tls === "capture")
    )
      throw invalid();
    return buildMailConfig({
      APP_ENV: this.config.get("APP_ENV"),
      ADMIN_SITE_URL: this.config.get("ADMIN_SITE_URL"),
      MAIL_TRANSPORT: "smtp",
      SMTP_FROM: value.sender,
      SMTP_HOST: value.host,
      SMTP_PORT: value.port,
      SMTP_TLS_MODE: value.tls,
      SMTP_USERNAME: value.username || undefined,
      SMTP_PASSWORD: value.secret || undefined
    });
  }

  async runtime(): Promise<Delivery> {
    const row = await this.db.integrationProfile.findUnique({ where });
    if (!row) throw unavailable();
    const managed = row.sealed !== null;
    try {
      return { version: row.version, managed, config: this.configuration(read(row)) };
    } catch {
      // Never fall back to the environment after losing the key or withdrawing a host.
      return { version: row.version, managed, config: { transport: "disabled" } };
    }
  }

  private view(row: Row) {
    let current: Profile | null = null;
    let blocked = false;
    try {
      current = read(row);
      this.configuration(current);
    } catch {
      blocked = true;
    }
    return {
      version: row.version,
      managed: row.sealed !== null,
      ready: profileKeyReady() && Boolean(this.config.get("ADMIN_SITE_URL")),
      blocked,
      choices: this.choices(),
      settings: projection(current)
    };
  }

  async get() {
    const row = await this.db.integrationProfile.findUnique({ where });
    if (!row) throw unavailable();
    return this.view(row);
  }

  async update(expected: number, settings: unknown, actorId: string) {
    if (!profileKeyReady()) throw unavailable();
    return structureTransaction(this.db, async (tx) => {
      const row = await tx.integrationProfile.findUnique({ where });
      if (!row || row.version !== expected) throw conflict();
      const version = expected + 1;
      let sealed: string | null = null;
      if (settings !== null) {
        let previous: Profile | null;
        try {
          previous = read(row);
        } catch {
          throw unavailable();
        }
        const data = prepare(settings, previous);
        try {
          this.configuration(data);
        } catch {
          throw invalid();
        }
        sealed = sealProfile("smtp", version, data);
      }
      const changed = await tx.integrationProfile.updateMany({
        where: { ...where, version: expected },
        data: { sealed, version }
      });
      if (changed.count !== 1) throw conflict();
      await this.audit.write(
        {
          actorId,
          action: "system.email_provider_updated",
          entityType: "IntegrationProfile",
          entityId: where.id,
          metadata: { version, enabled: sealed !== null }
        },
        tx
      );
      return this.view({ version, sealed });
    });
  }
}
