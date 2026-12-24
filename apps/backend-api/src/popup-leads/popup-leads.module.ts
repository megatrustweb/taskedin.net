import { Module } from "@nestjs/common";

import { DatabaseModule } from "../database/database.module.js";
import { AuditModule } from "../audit/audit.module.js";
import { OdooModule } from "../odoo/odoo.module.js";
import { AdminPopupLeadsController } from "./admin-popup-leads.controller.js";
import { PopupLeadsAdminService } from "./popup-leads-admin.service.js";
import { PopupLeadSubmissionService } from "./popup-lead-submission.service.js";
import { PublicPopupLeadsController } from "./public-popup-leads.controller.js";

@Module({
  imports: [AuditModule, DatabaseModule, OdooModule],
  controllers: [AdminPopupLeadsController, PublicPopupLeadsController],
  providers: [PopupLeadsAdminService, PopupLeadSubmissionService]
})
export class PopupLeadsModule {}
