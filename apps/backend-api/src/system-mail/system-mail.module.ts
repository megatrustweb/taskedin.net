import { Global, Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { TrustedAdminOriginGuard } from "../auth/trusted-admin-origin.guard.js";
import { SystemSecurityModule } from "../system-security/system-security.module.js";
import { EmailController } from "./email.controller.js";
import { EmailSettings } from "./email-settings.js";
import { SystemMailer } from "./system-mailer.js";
import { SmtpProvider } from "./smtp-provider.js";
import { StaffInvitations } from "./staff-invitations.js";
import { InvitationsController } from "./invitations.controller.js";

@Global()
@Module({
  imports: [AuditModule, SystemSecurityModule],
  controllers: [EmailController, InvitationsController],
  providers: [EmailSettings, SmtpProvider, SystemMailer, StaffInvitations, TrustedAdminOriginGuard],
  exports: [SystemMailer, StaffInvitations]
})
export class SystemMailModule {}
