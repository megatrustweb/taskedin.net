import { Body, Controller, Get, Header, Inject, Param, Patch, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiTags } from "@nestjs/swagger";
import type { RequestStatus } from "@taskedin/database/client";
import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import {
  CreateRequestTypeDto,
  UpdateRequestTypeDto,
  UpdateSubmissionStatusDto
} from "./dto/forms.dto.js";
import { FormsService } from "./forms.service.js";

@ApiTags("forms")
@ApiBearerAuth()
@Controller("forms")
export class FormsController {
  constructor(@Inject(FormsService) private readonly forms: FormsService) {}

  @Get("request-types")
  @RequirePermissions("forms.read")
  requestTypes() {
    return this.forms.requestTypes();
  }

  @Post("request-types")
  @ApiBody({ type: CreateRequestTypeDto })
  @RequirePermissions("forms.types.write")
  createRequestType(
    @Body(strictValidationPipe(CreateRequestTypeDto)) dto: CreateRequestTypeDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.forms.createRequestType(dto, actor?.id);
  }

  @Patch("request-types/:id")
  @ApiBody({ type: UpdateRequestTypeDto })
  @RequirePermissions("forms.types.write")
  updateRequestType(
    @Param("id") id: string,
    @Body(strictValidationPipe(UpdateRequestTypeDto)) dto: UpdateRequestTypeDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.forms.updateRequestType(id, dto, actor?.id);
  }

  @Get("submissions")
  @RequirePermissions("forms.read")
  submissions() {
    return this.forms.submissions();
  }

  @Get("submissions/export.csv")
  @Header("Content-Type", "text/csv; charset=utf-8")
  @Header("Content-Disposition", 'attachment; filename="taskedin-service-requests.csv"')
  @RequirePermissions("forms.read", "forms.export")
  exportSubmissions(@CurrentStaff() actor: AuthenticatedStaff) {
    return this.forms.exportSubmissionsCsv(actor.permissions.includes("quotes.read"));
  }

  @Get("submissions/:id")
  @RequirePermissions("forms.read")
  submission(@Param("id") id: string) {
    return this.forms.submission(id);
  }

  @Patch("submissions/:id/status")
  @RequirePermissions("forms.write")
  updateSubmissionStatus(
    @Param("id") id: string,
    @Body(strictValidationPipe(UpdateSubmissionStatusDto)) dto: UpdateSubmissionStatusDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.forms.updateSubmissionStatus(id, dto.status as RequestStatus, actor?.id);
  }
}
