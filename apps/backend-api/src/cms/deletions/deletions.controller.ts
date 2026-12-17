import { Body, Controller, HttpCode, Inject, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiTags } from "@nestjs/swagger";
import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../../common/decorators/current-staff.decorator.js";
import { strictValidationPipe } from "../../common/validation/strict-validation-pipe.js";
import { DeletionSubjectDto, ConfirmDeletionDto } from "./deletion.dto.js";
import { DeletionsService } from "./deletions.service.js";

// Both handlers are staff-only. The service checks the kind-specific write and
// publish permissions again against the actual target rows in the transaction.
@ApiTags("cms-deletions")
@ApiBearerAuth()
@Controller("cms/deletions")
export class DeletionsController {
  constructor(@Inject(DeletionsService) private readonly deletions: DeletionsService) {}

  @Post("preview")
  @HttpCode(200)
  @ApiBody({ type: DeletionSubjectDto })
  preview(
    @Body(strictValidationPipe(DeletionSubjectDto)) dto: DeletionSubjectDto,
    @CurrentStaff() actor: AuthenticatedStaff
  ) {
    return this.deletions.preview(dto, actor);
  }

  @Post("confirm")
  @HttpCode(200)
  @ApiBody({ type: ConfirmDeletionDto })
  confirm(
    @Body(strictValidationPipe(ConfirmDeletionDto)) dto: ConfirmDeletionDto,
    @CurrentStaff() actor: AuthenticatedStaff
  ) {
    return this.deletions.confirm(dto, actor);
  }
}
