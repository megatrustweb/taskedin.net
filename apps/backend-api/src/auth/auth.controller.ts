import {
  Body,
  Controller,
  Get,
  Inject,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
  ValidationPipe
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { Public } from "../common/decorators/permissions.decorator.js";
import {
  CurrentStaff,
  type AuthenticatedStaff,
  type StaffRequest
} from "../common/decorators/current-staff.decorator.js";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard.js";
import { AuthService } from "./auth.service.js";
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  ResetPasswordDto,
  UpdateProfileDto
} from "./dto/auth.dto.js";
import { ADMIN_SESSION_COOKIE } from "./auth-session.js";
import { ProfileService } from "./profile.service.js";
import { TrustedAdminOriginGuard } from "./trusted-admin-origin.guard.js";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(ProfileService) private readonly profile: ProfileService
  ) {}

  @Public()
  @Post("login")
  async login(
    @Body(
      new ValidationPipe({
        expectedType: LoginDto,
        forbidNonWhitelisted: true,
        transform: true,
        whitelist: true
      })
    )
    dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response
  ) {
    const session = await this.auth.login(
      dto.email,
      dto.password,
      dto.rememberMe,
      request.ip,
      dto.code
    );
    response.cookie(
      ADMIN_SESSION_COOKIE,
      session.accessToken,
      this.auth.sessionCookieOptions(session.persistent, session.days)
    );
    return {
      sessionExpiresAt: session.sessionExpiresAt,
      staff: session.staff
    };
  }

  @Post("logout")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, TrustedAdminOriginGuard)
  async logout(@Req() request: StaffRequest, @Res({ passthrough: true }) response: Response) {
    await this.auth.revokeSession(
      request.sessionJti ?? "",
      Date.parse(request.sessionExpiresAt ?? "")
    );
    response.clearCookie(ADMIN_SESSION_COOKIE, this.auth.sessionCookieOptions(false));
    return { message: "Staff session ended." };
  }

  @Get("session")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  session(@CurrentStaff() staff: AuthenticatedStaff, @Req() request: Request) {
    return {
      sessionExpiresAt: (request as StaffRequest).sessionExpiresAt,
      staff
    };
  }

  @Get("me")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  me(@CurrentStaff() staff: AuthenticatedStaff) {
    return staff;
  }

  @Patch("profile")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  updateProfile(
    @Body(strictAuthPipe(UpdateProfileDto)) dto: UpdateProfileDto,
    @CurrentStaff() staff: AuthenticatedStaff
  ) {
    return this.profile.update(staff.id, dto);
  }

  @Post("change-password")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async changePassword(
    @Body(strictAuthPipe(ChangePasswordDto)) dto: ChangePasswordDto,
    @CurrentStaff() staff: AuthenticatedStaff,
    @Req() request: StaffRequest,
    @Res({ passthrough: true }) response: Response
  ) {
    const changed = await this.profile.changePassword(staff.id, dto);
    const rememberMe = request.sessionRememberMe === true;
    const session = await this.auth.issueSession(
      { id: changed.staff.id, email: changed.staff.email, sessionVersion: changed.sessionVersion },
      rememberMe,
      { rotatedFrom: request.sessionJti }
    );
    response.cookie(
      ADMIN_SESSION_COOKIE,
      session.accessToken,
      this.auth.sessionCookieOptions(session.persistent, session.days)
    );
    return { sessionExpiresAt: session.sessionExpiresAt, staff: changed.staff };
  }

  @Public()
  @Post("forgot-password")
  forgotPassword(
    @Body(
      new ValidationPipe({
        expectedType: ForgotPasswordDto,
        forbidNonWhitelisted: true,
        transform: true,
        whitelist: true
      })
    )
    dto: ForgotPasswordDto,
    @Req() request: Request
  ) {
    return this.auth.createPasswordReset(dto.email, request.ip);
  }

  @Public()
  @Post("reset-password")
  resetPassword(
    @Body(
      new ValidationPipe({
        expectedType: ResetPasswordDto,
        forbidNonWhitelisted: true,
        transform: true,
        whitelist: true
      })
    )
    dto: ResetPasswordDto
  ) {
    return this.auth.resetPassword(dto.token, dto.password);
  }
}

function strictAuthPipe(expectedType: new () => object) {
  return new ValidationPipe({
    expectedType,
    forbidNonWhitelisted: true,
    transform: true,
    whitelist: true
  });
}
