import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../../common/validation/strict-validation-pipe.js";
import { PageDomainGuard } from "../pages/page-domain.guard.js";
import { DiscardDraftDto, EditorialSaveDto } from "./editorial.dto.js";
import { EditorialService } from "./editorial.service.js";

@ApiTags("cms-editorial")
@ApiBearerAuth()
@Controller("cms")
export class EditorialController {
  constructor(@Inject(EditorialService) private readonly editorial: EditorialService) {}
  @Get("pages/:id/editorial")
  @UseGuards(PageDomainGuard)
  @RequirePermissions("pages.read", "pages.write")
  readPage(@Param("id", ParseUUIDPipe) id: string) {
    return this.editorial.read({ ownerType: "page", ownerId: id });
  }
  @Post("pages/:id/editorial")
  @UseGuards(PageDomainGuard)
  @RequirePermissions("pages.write")
  savePage(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(strictValidationPipe(EditorialSaveDto)) dto: EditorialSaveDto,
    @CurrentStaff() actor: AuthenticatedStaff
  ) {
    return this.editorial.save({ ownerType: "page", ownerId: id }, dto, actor);
  }
  @Post("pages/:id/editorial/discard")
  @UseGuards(PageDomainGuard)
  @RequirePermissions("pages.write")
  discardPage(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(strictValidationPipe(DiscardDraftDto)) dto: DiscardDraftDto,
    @CurrentStaff() actor: AuthenticatedStaff
  ) {
    return this.editorial.discard({ ownerType: "page", ownerId: id }, dto, actor);
  }
  @Post("templates/:id/editorial/discard")
  @RequirePermissions("templates.write")
  discardTemplate(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(strictValidationPipe(DiscardDraftDto)) dto: DiscardDraftDto,
    @CurrentStaff() actor: AuthenticatedStaff
  ) {
    return this.editorial.discard({ ownerType: "template", ownerId: id }, dto, actor);
  }
  @Get("templates/:id/editorial")
  @RequirePermissions("templates.read", "templates.write")
  readTemplate(@Param("id", ParseUUIDPipe) id: string) {
    return this.editorial.read({ ownerType: "template", ownerId: id });
  }
  @Post("templates/:id/editorial")
  @RequirePermissions("templates.write")
  saveTemplate(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(strictValidationPipe(EditorialSaveDto)) dto: EditorialSaveDto,
    @CurrentStaff() actor: AuthenticatedStaff
  ) {
    return this.editorial.save({ ownerType: "template", ownerId: id }, dto, actor);
  }
}
