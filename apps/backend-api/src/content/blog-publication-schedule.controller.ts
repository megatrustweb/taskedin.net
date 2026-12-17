import { Body, Controller, Inject, Param, Patch } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";

import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import { BlogPublicationScheduleService } from "./blog-publication-schedule.service.js";
import { BlogPublicationScheduleDto } from "./dto/blog-publication-schedule.dto.js";

@ApiTags("content")
@ApiBearerAuth()
@Controller("content/blog-posts")
export class BlogPublicationScheduleController {
  constructor(
    @Inject(BlogPublicationScheduleService)
    private readonly schedules: BlogPublicationScheduleService
  ) {}

  @Patch(":id/schedule")
  @RequirePermissions("blog.publish", "pages.publish")
  setSchedule(
    @Param("id") id: string,
    @Body(strictValidationPipe(BlogPublicationScheduleDto)) dto: BlogPublicationScheduleDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.schedules.setSchedule(id, dto, actor?.id);
  }
}
