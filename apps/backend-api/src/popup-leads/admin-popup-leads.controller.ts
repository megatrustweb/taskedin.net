import { Body, Controller, Get, Inject, Param, Patch, Post, ValidationPipe } from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiTags } from "@nestjs/swagger";

import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import {
  PopupLeadIdParamDto,
  SearchPopupLeadsDto,
  UpdatePopupLeadStatusDto
} from "./dto/admin-popup-leads.dto.js";
import { PopupLeadsAdminService } from "./popup-leads-admin.service.js";

const strictPipe = <Dto>(expectedType: new () => Dto) =>
  new ValidationPipe({
    expectedType,
    forbidNonWhitelisted: true,
    transform: true,
    whitelist: true
  });

@ApiTags("popup-leads")
@ApiBearerAuth()
@Controller("forms/popup-leads")
export class AdminPopupLeadsController {
  constructor(
    @Inject(PopupLeadsAdminService) private readonly popupLeads: PopupLeadsAdminService
  ) {}

  @Post("search")
  @ApiBody({ type: SearchPopupLeadsDto })
  @RequirePermissions("popup_leads.read")
  search(@Body(strictPipe(SearchPopupLeadsDto)) dto: SearchPopupLeadsDto) {
    return this.popupLeads.search(dto);
  }

  @Get(":id")
  @RequirePermissions("popup_leads.read")
  get(@Param(strictPipe(PopupLeadIdParamDto)) params: PopupLeadIdParamDto) {
    return this.popupLeads.get(params.id);
  }

  @Patch(":id/status")
  @ApiBody({ type: UpdatePopupLeadStatusDto })
  @RequirePermissions("popup_leads.write")
  updateStatus(
    @Param(strictPipe(PopupLeadIdParamDto)) params: PopupLeadIdParamDto,
    @Body(strictPipe(UpdatePopupLeadStatusDto)) dto: UpdatePopupLeadStatusDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.popupLeads.updateStatus(params.id, dto, actor?.id);
  }
}
