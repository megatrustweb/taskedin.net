import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { OdooQueueService } from "./odoo-queue.service.js";
import { OdooService } from "./odoo.service.js";
import { OdooController } from "./odoo.controller.js";

@Module({
  imports: [AuditModule],
  controllers: [OdooController],
  providers: [OdooQueueService, OdooService],
  exports: [OdooQueueService, OdooService]
})
export class OdooModule {}
