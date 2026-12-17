import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import { createTransport, type SendMailOptions, type Transporter } from "nodemailer";
import { z } from "zod";
import type { MailConfig } from "../config/mail.config.js";

export interface PasswordResetMailInput {
  to: string;
  token: string;
  ttlMinutes: number;
}

export interface PasswordResetTransport {
  close(): void;
  sendMail(message: SendMailOptions): Promise<unknown>;
}

@Injectable()
export class PasswordResetMailer implements OnModuleDestroy {
  constructor(
    private readonly transport?: PasswordResetTransport,
    private readonly config?: { adminSiteUrl: string; sender: string }
  ) {}

  async sendReset(input: PasswordResetMailInput): Promise<void> {
    if (!this.transport || !this.config) throw new Error("Password reset mail is disabled.");
    const recipient = z
      .string()
      .email()
      .refine((value) => !/[\r\n]/u.test(value))
      .parse(input.to);
    const resetUrl = new URL("/reset-password", this.config.adminSiteUrl);
    resetUrl.searchParams.set("token", input.token);
    await this.transport.sendMail({
      from: this.config.sender,
      to: { address: recipient, name: "" },
      subject: "Taskedin staff password reset",
      text:
        `Reset your staff password: ${resetUrl.toString()}\n` +
        `This link expires in ${input.ttlMinutes} minutes.`
    });
  }

  onModuleDestroy() {
    this.transport?.close();
  }
}

export function createPasswordResetMailer(config: MailConfig): PasswordResetMailer {
  if (config.transport === "disabled") return new PasswordResetMailer();
  const transport: Transporter = createTransport(config.transportOptions);
  return new PasswordResetMailer(transport, config);
}
