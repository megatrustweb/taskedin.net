import { Module } from "@nestjs/common";
import { VerificationController, VerificationService } from "./verification.js";
import { ConnectionController } from "./connection.controller.js";
import { ConnectionService } from "./connection.service.js";
import { SystemSecurityModule } from "../system-security/system-security.module.js";
import { AuditModule } from "../audit/audit.module.js";
import { OdooQueueService } from "./odoo-queue.service.js";
import { OdooService } from "./odoo.service.js";
import { OdooController } from "./odoo.controller.js";

@Module({
  imports: [AuditModule, SystemSecurityModule],
  controllers: [OdooController, ConnectionController, VerificationController],
  providers: [OdooQueueService, OdooService, ConnectionService, VerificationService],
  exports: [OdooQueueService, OdooService]
})
export class OdooModule {}
