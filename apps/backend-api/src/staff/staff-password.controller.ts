import {
  Body,
  Controller,
  ForbiddenException,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards
} from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiProperty, ApiPropertyOptional, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { IsInt, IsString, MaxLength, Min, MinLength } from "class-validator";
import { TrustedAdminOriginGuard } from "../auth/trusted-admin-origin.guard.js";
import type { StaffRequest } from "../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import { ProofDto } from "../system-security/security.controller.js";
import { StaffPasswordService } from "./staff-password.service.js";

export class StaffPasswordDto extends ProofDto {
  @ApiProperty({ type: String, format: "password", writeOnly: true })
  declare password: string;
  @ApiPropertyOptional({ type: String, writeOnly: true })
  declare code?: string;
  @ApiProperty({ type: Number, minimum: 1 })
  @IsInt()
  @Min(1)
  expectedVersion!: number;
  @ApiProperty({ type: String, format: "password", writeOnly: true, minLength: 12, maxLength: 256 })
  @IsString()
  @MinLength(12)
  @MaxLength(256)
  newPassword!: string;
}

@ApiTags("staff")
@ApiBearerAuth()
@Controller("staff")
export class StaffPasswordController {
  constructor(@Inject(StaffPasswordService) private readonly service: StaffPasswordService) {}

  @Post(":id/password")
  @ApiBody({ type: StaffPasswordDto })
  @UseGuards(TrustedAdminOriginGuard)
  @RequirePermissions("staff.read", "staff.write")
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  change(
    @Req() request: StaffRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(strictValidationPipe(StaffPasswordDto)) input: StaffPasswordDto
  ) {
    if (!request.sessionJti || request.staff?.role?.key !== "super_admin")
      throw new ForbiddenException();
    return this.service.change(request.staff.id, request.sessionJti, id, input);
  }
}
