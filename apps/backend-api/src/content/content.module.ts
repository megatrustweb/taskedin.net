import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { CmsModule } from "../cms/cms.module.js";
import { DatabaseModule } from "../database/database.module.js";
import { BlogPublicationScheduleController } from "./blog-publication-schedule.controller.js";
import { BlogPublicationScheduleService } from "./blog-publication-schedule.service.js";
import { BlogPublicationScheduler } from "./blog-publication.scheduler.js";
import { ContentController } from "./content.controller.js";
import { ContentService } from "./content.service.js";

import { PricingController } from "./pricing/pricing.controller.js";
import { PricingService } from "./pricing/pricing.service.js";

@Module({
  imports: [DatabaseModule, AuditModule, CmsModule],
  controllers: [ContentController, PricingController, BlogPublicationScheduleController],
  providers: [
    ContentService,
    PricingService,
    BlogPublicationScheduleService,
    BlogPublicationScheduler
  ]
})
export class ContentModule {}
