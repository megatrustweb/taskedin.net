import {
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
  Param,
  ParseUUIDPipe
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf
} from "class-validator";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import type { StaffRequest } from "../common/decorators/current-staff.decorator.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import { TrustedAdminOriginGuard } from "../auth/trusted-admin-origin.guard.js";
import { MfaService } from "../system-security/mfa.service.js";
import { ProofDto } from "../system-security/security.controller.js";
import { EmailSettings } from "./email-settings.js";
import { SmtpProvider } from "./smtp-provider.js";
import { events, type MailEvent } from "./mail-templates.js";

class MailPolicyDto extends ProofDto {
  @IsInt() @Min(0) version!: number;
  @IsBoolean() enabled!: boolean;
  @IsString() @MaxLength(80) @Matches(/^[^<>\p{Cc}]*$/u) senderName!: string;
  @ValidateIf((_dto, value) => value !== "") @IsEmail() @MaxLength(254) replyTo!: string;
}
export class SmtpProviderDto extends ProofDto {
  @IsInt() @Min(1) @Max(2147483646) version!: number;
  @ValidateIf((_dto, value) => value !== null) @IsObject() settings!: object | null;
}
class LanguageDto extends ProofDto {
  @IsIn(["ar", "en"]) language!: string;
}
export class EmailTestDto extends LanguageDto {
  @IsInt() @Min(1) providerVersion!: number;
  @IsInt() @Min(0) policyVersion!: number;
}
class TemplateDto extends LanguageDto {
  @IsIn([...events]) event!: MailEvent;
  @IsInt() @Min(0) version!: number;
  @IsBoolean() enabled!: boolean;
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  recipients!: string[];
  @IsString() @MinLength(1) @MaxLength(160) subjectAr!: string;
  @IsString() @MinLength(1) @MaxLength(160) subjectEn!: string;
  @IsString() @MinLength(1) @MaxLength(3000) bodyAr!: string;
  @IsString() @MinLength(1) @MaxLength(3000) bodyEn!: string;
}
class LogsDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(100000) page = 1;
  @IsOptional() @IsIn([...events, "TEST"]) event?: MailEvent | "TEST";
  @IsOptional() @IsIn(["CAPTURED", "FAILED", "PENDING", "ACCEPTED"]) status?: string;
}

@Controller("system/email")
export class EmailController {
  constructor(
    @Inject(EmailSettings) private readonly service: EmailSettings,
    @Inject(MfaService) private readonly mfa: MfaService,
    @Inject(SmtpProvider) private readonly smtp: SmtpProvider
  ) {}
  @Get("provider")
  @RequirePermissions("system.read", "system.write", "system.email.configure")
  @Header("Cache-Control", "private, no-store")
  provider() {
    return this.smtp.get();
  }
  @Patch("provider")
  @UseGuards(TrustedAdminOriginGuard)
  @RequirePermissions("system.read", "system.write", "system.email.configure")
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Header("Cache-Control", "private, no-store")
  async updateProvider(
    @Req() req: StaffRequest,
    @Body(strictValidationPipe(SmtpProviderDto)) dto: SmtpProviderDto
  ) {
    const id = req.staff!.id;
    await this.mfa.stepUp(id, dto);
    return this.smtp.update(dto.version, dto.settings, id);
  }
  @Get()
  @RequirePermissions("system.read")
  @Header("Cache-Control", "private, no-store")
  overview() {
    return this.service.overview();
  }
  @Get("templates")
  @RequirePermissions("system.read")
  @Header("Cache-Control", "private, no-store")
  templates() {
    return this.service.templates();
  }
  @Get("recipients")
  @RequirePermissions("system.write")
  @Header("Cache-Control", "private, no-store")
  recipients() {
    return this.service.recipients();
  }
  @Get("logs")
  @RequirePermissions("system.read")
  @Header("Cache-Control", "private, no-store")
  logs(@Query(strictValidationPipe(LogsDto)) dto: LogsDto) {
    return this.service.logs(dto.page, dto.status, dto.event);
  }
  @Post("policy")
  @UseGuards(TrustedAdminOriginGuard)
  @RequirePermissions("system.write")
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async save(
    @Req() req: StaffRequest,
    @Body(strictValidationPipe(MailPolicyDto)) dto: MailPolicyDto
  ) {
    const id = req.staff!.id;
    await this.mfa.stepUp(id, dto);
    return this.service.savePolicy(dto, id);
  }
  @Post("templates")
  @UseGuards(TrustedAdminOriginGuard)
  @RequirePermissions("system.write")
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async template(
    @Req() req: StaffRequest,
    @Body(strictValidationPipe(TemplateDto)) dto: TemplateDto
  ) {
    const id = req.staff!.id;
    await this.mfa.stepUp(id, dto);
    return this.service.saveTemplate(dto, id);
  }
  @Post("logs/:id/retry")
  @UseGuards(TrustedAdminOriginGuard)
  @RequirePermissions("system.read", "system.write", "system.jobs.retry")
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async retry(
    @Req() req: StaffRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(strictValidationPipe(ProofDto)) input: ProofDto
  ) {
    await this.mfa.stepUp(req.staff!.id, input);
    return this.service.retry(id, req.staff!.id);
  }
  @Post("test")
  @UseGuards(TrustedAdminOriginGuard)
  @RequirePermissions("system.email.test")
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  async test(
    @Req() req: StaffRequest,
    @Body(strictValidationPipe(EmailTestDto)) dto: EmailTestDto
  ) {
    const id = req.staff!.id;
    const { email } = await this.mfa.stepUp(id, dto);
    return this.service.test(id, email, dto.language, dto.providerVersion, dto.policyVersion);
  }
}
