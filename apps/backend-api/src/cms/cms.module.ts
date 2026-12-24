import { EditorialService } from "./editorial/editorial.service.js";
import { EditorialController } from "./editorial/editorial.controller.js";
import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { DeletionsService } from "./deletions/deletions.service.js";
import { DeletionsController } from "./deletions/deletions.controller.js";
import { BlocksController } from "./blocks/blocks.controller.js";
import { BlocksService } from "./blocks/blocks.service.js";
import { CompositionSnapshotService } from "./composition/composition-snapshot.service.js";
import { PageCompositionService } from "./composition/page-composition.service.js";
import { TemplateCompositionService } from "./composition/template-composition.service.js";
import { PagePublicationService } from "./pages/page-publication.service.js";
import { PagesController } from "./pages/pages.controller.js";
import { PagesService } from "./pages/pages.service.js";
import { PrivatePreviewController } from "./private-preview/private-preview.controller.js";
import { PrivatePreviewService } from "./private-preview/private-preview.service.js";
import { PrivatePreviewStore } from "./private-preview/private-preview.store.js";
import { PopupsController } from "./popups/popups.controller.js";
import { PopupsService } from "./popups/popups.service.js";
import { PopupTypeDefaultsService } from "./popups/popup-type-defaults.service.js";
import { PreviewMediaService } from "./shared/preview-media.service.js";
import { SectionWriteValidationService } from "./shared/section-write-validation.service.js";
import { TemplatesController } from "./templates/templates.controller.js";
import { TemplatesService } from "./templates/templates.service.js";
import { TemplateUsageService } from "./templates/template-usage.service.js";

@Module({
  imports: [AuditModule],
  controllers: [
    EditorialController,
    DeletionsController,
    BlocksController,
    TemplatesController,
    PopupsController,
    PagesController,
    PrivatePreviewController
  ],
  exports: [PagePublicationService],
  providers: [
    EditorialService,
    DeletionsService,
    BlocksService,
    PreviewMediaService,
    SectionWriteValidationService,
    CompositionSnapshotService,
    PageCompositionService,
    PagePublicationService,
    PagesService,
    PrivatePreviewService,
    PrivatePreviewStore,
    PopupsService,
    PopupTypeDefaultsService,
    TemplateCompositionService,
    TemplatesService,
    TemplateUsageService
  ]
})
export class CmsModule {}
