import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { TrustedAdminOriginGuard } from "../auth/trusted-admin-origin.guard.js";
import { SecurityController, MfaController } from "./security.controller.js";
import { MfaService } from "./mfa.service.js";
import { SecurityPolicy } from "./security-policy.js";

@Module({
  imports: [AuditModule],
  controllers: [SecurityController, MfaController],
  providers: [SecurityPolicy, MfaService, TrustedAdminOriginGuard],
  exports: [SecurityPolicy, MfaService]
})
export class SystemSecurityModule {}
