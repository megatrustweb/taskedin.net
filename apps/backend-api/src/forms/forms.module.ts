import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { FormsController } from "./forms.controller.js";
import { FormsService } from "./forms.service.js";
import { QuotesController } from "./quotes.controller.js";
import { QuotesService } from "./quotes.service.js";

@Module({
  imports: [AuditModule],
  controllers: [FormsController, QuotesController],
  providers: [FormsService, QuotesService],
  exports: [FormsService]
})
export class FormsModule {}
