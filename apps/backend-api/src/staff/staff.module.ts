import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { StaffController } from "./staff.controller.js";
import { StaffPasswordController } from "./staff-password.controller.js";
import { StaffPasswordService } from "./staff-password.service.js";
import { StaffRemovalService } from "./staff-removal.service.js";
import { StaffService } from "./staff.service.js";
import { SystemMailModule } from "../system-mail/system-mail.module.js";
import { SystemSecurityModule } from "../system-security/system-security.module.js";

@Module({
  imports: [AuditModule, SystemMailModule, SystemSecurityModule],
  controllers: [StaffController, StaffPasswordController],
  providers: [StaffRemovalService, StaffService, StaffPasswordService]
})
export class StaffModule {}
