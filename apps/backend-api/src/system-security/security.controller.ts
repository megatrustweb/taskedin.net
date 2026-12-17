import {
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import {
  IsBoolean,
  ArrayUnique,
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  MinLength,
  Min,
  Max,
  Matches,
  MaxLength,
  ValidateIf
} from "class-validator";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import type { StaffRequest } from "../common/decorators/current-staff.decorator.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import { TrustedAdminOriginGuard } from "../auth/trusted-admin-origin.guard.js";
import { MfaService } from "./mfa.service.js";
import { SecurityPolicy } from "./security-policy.js";
import { SystemMailer } from "../system-mail/system-mailer.js";

export class ProofDto {
  @IsString() @MinLength(1) @MaxLength(256) password!: string;
  @IsOptional() @Matches(/^(?:\d{6}|[a-f\d]{20})$/i) code?: string;
}
class PolicyDto extends ProofDto {
  @ValidateIf((_dto, value) => value !== undefined)
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(256)
  @IsString({ each: true })
  @MaxLength(128, { each: true })
  requiredMfaRoleIds?: string[];
  @IsInt() @Min(0) version!: number;
  @ValidateIf((_dto, value) => value !== null) @IsInt() @Min(5) @Max(1440) sessionMinutes!:
    | number
    | null;
  @ValidateIf((_dto, value) => value !== null) @IsInt() @Min(1) @Max(90) rememberDays!:
    | number
    | null;
  @IsBoolean() allowRemember!: boolean;
  @ValidateIf((_dto, value) => value !== undefined) @IsBoolean() captchaRequired?: boolean;
  @IsOptional() @IsInt() @Min(3) @Max(10) accountAttempts?: number | null;
  @IsOptional() @IsInt() @Min(5) @Max(30) sourceAttempts?: number | null;
  @IsOptional() @IsInt() @Min(12) @Max(64) minimumPasswordLength?: number | null;
}
class ActivateDto {
  @Matches(/^\d{6}$/) code!: string;
}

@Controller("system/security")
export class SecurityController {
  constructor(
    @Inject(SecurityPolicy) private readonly policy: SecurityPolicy,
    @Inject(SystemMailer) private readonly mail: SystemMailer,
    @Inject(MfaService) private readonly mfa: MfaService
  ) {}
  @Get()
  @RequirePermissions("system.read")
  @Header("Cache-Control", "private, no-store")
  read(@Req() request: StaffRequest) {
    return this.policy.overview(request.staff!.id);
  }
  @Post("policy")
  @UseGuards(TrustedAdminOriginGuard)
  @RequirePermissions("system.write")
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async update(
    @Req() request: StaffRequest,
    @Body(strictValidationPipe(PolicyDto)) dto: PolicyDto
  ) {
    const actor = request.staff!.id;
    const proof = await this.mfa.stepUp(actor, dto);
    const result = await this.policy.save(actor, dto, proof.enabled);
    this.mail.notify("SECURITY");
    return result;
  }
  @Get("sessions")
  @RequirePermissions("system.read")
  @Header("Cache-Control", "private, no-store")
  sessions(@Req() request: StaffRequest) {
    return this.policy.sessions(request.sessionJti!);
  }
  @Post("sessions/:id/revoke")
  @UseGuards(TrustedAdminOriginGuard)
  @RequirePermissions("system.sessions.revoke")
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async revoke(
    @Req() request: StaffRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(strictValidationPipe(ProofDto)) dto: ProofDto
  ) {
    const actor = request.staff!.id;
    await this.mfa.stepUp(actor, dto);
    return this.policy.revoke(id, actor, request.sessionJti!);
  }
}

@Controller("auth/mfa")
export class MfaController {
  constructor(@Inject(MfaService) private readonly mfa: MfaService) {}
  @Get()
  @Header("Cache-Control", "private, no-store")
  state(@Req() request: StaffRequest) {
    return this.mfa.state(request.staff!.id);
  }
  @Post("begin")
  @UseGuards(TrustedAdminOriginGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Header("Cache-Control", "private, no-store")
  begin(@Req() request: StaffRequest, @Body(strictValidationPipe(ProofDto)) dto: ProofDto) {
    return this.mfa.begin(request.staff!.id, dto, request.sessionJti!);
  }
  @Post("confirm")
  @UseGuards(TrustedAdminOriginGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Header("Cache-Control", "private, no-store")
  confirm(@Req() request: StaffRequest, @Body(strictValidationPipe(ActivateDto)) dto: ActivateDto) {
    return this.mfa.finish(request.staff!.id, dto.code, request.sessionJti!);
  }
  @Post("disable")
  @UseGuards(TrustedAdminOriginGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  disable(@Req() request: StaffRequest, @Body(strictValidationPipe(ProofDto)) dto: ProofDto) {
    return this.mfa.disable(request.staff!.id, dto, request.sessionJti!);
  }
}
