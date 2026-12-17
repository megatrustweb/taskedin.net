import { Body, Controller, Delete, Get, Inject, Param, Patch, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiTags } from "@nestjs/swagger";
import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import {
  CreateExternalLinkDto,
  UpdateBrandingSettingsDto,
  UpdateExternalLinkDto,
  UpdateSiteSettingsDto
} from "./dto/settings.dto.js";
import { SettingsService } from "./settings.service.js";

@ApiTags("settings")
@ApiBearerAuth()
@Controller("settings")
export class SettingsController {
  constructor(@Inject(SettingsService) private readonly settings: SettingsService) {}

  @Get("site")
  @RequirePermissions("settings.read")
  site() {
    return this.settings.site();
  }

  @Patch("site")
  @ApiBody({ type: UpdateSiteSettingsDto })
  @RequirePermissions("settings.write")
  updateSite(
    @Body(strictValidationPipe(UpdateSiteSettingsDto)) dto: UpdateSiteSettingsDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.settings.updateSite(dto, actor?.id);
  }

  @Get("branding")
  @RequirePermissions("branding.read")
  branding() {
    return this.settings.branding();
  }

  @Patch("branding")
  @ApiBody({ type: UpdateBrandingSettingsDto })
  @RequirePermissions("branding.write")
  updateBranding(
    @Body(strictValidationPipe(UpdateBrandingSettingsDto)) dto: UpdateBrandingSettingsDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.settings.updateBranding(dto, actor?.id);
  }

  @Get("external-links")
  @RequirePermissions("external_links.read")
  externalLinks() {
    return this.settings.externalLinks();
  }

  @Post("external-links")
  @ApiBody({ type: CreateExternalLinkDto })
  @RequirePermissions("external_links.write")
  createExternalLink(
    @Body(strictValidationPipe(CreateExternalLinkDto)) dto: CreateExternalLinkDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.settings.createExternalLink(dto, actor?.id);
  }

  @Patch("external-links/:id")
  @ApiBody({ type: UpdateExternalLinkDto })
  @RequirePermissions("external_links.write")
  updateExternalLink(
    @Param("id") id: string,
    @Body(strictValidationPipe(UpdateExternalLinkDto)) dto: UpdateExternalLinkDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.settings.updateExternalLink(id, dto, actor?.id);
  }

  @Delete("external-links/:id")
  @RequirePermissions("external_links.write")
  disableExternalLink(@Param("id") id: string, @CurrentStaff() actor?: AuthenticatedStaff) {
    return this.settings.disableExternalLink(id, actor?.id);
  }
}
