import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Param,
  Post,
  Req,
  UseGuards
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { IsInt, Min } from "class-validator";
import { PrismaService } from "../database/prisma.service.js";
import { assertCanAssignRole, loadGrantActor } from "../common/authorization/grant-policy.js";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import type { StaffRequest } from "../common/decorators/current-staff.decorator.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import { TrustedAdminOriginGuard } from "../auth/trusted-admin-origin.guard.js";
import { MfaService } from "../system-security/mfa.service.js";
import { ProofDto } from "../system-security/security.controller.js";
import { StaffInvitations } from "./staff-invitations.js";

class ResendDto extends ProofDto {
  @IsInt() @Min(1) version!: number;
}
@Controller("system/email/invitations")
@RequirePermissions("staff.write")
export class InvitationsController {
  constructor(
    @Inject(StaffInvitations) private readonly invites: StaffInvitations,
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(MfaService) private readonly mfa: MfaService
  ) {}
  @Get()
  @Header("Cache-Control", "private, no-store")
  async status() {
    return { enabled: await this.invites.available() };
  }
  @Get(":id")
  @Header("Cache-Control", "private, no-store")
  async eligible(@Param("id") id: string) {
    const staff = await this.db.staffUser.findFirst({
      where: { id, passwordHash: null, status: "DISABLED" },
      select: { id: true }
    });
    return { enabled: !!staff && (await this.invites.available()) };
  }
  @Post(":id")
  @UseGuards(TrustedAdminOriginGuard)
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  async resend(
    @Req() req: StaffRequest,
    @Param("id") id: string,
    @Body(strictValidationPipe(ResendDto)) dto: ResendDto
  ) {
    const actorId = req.staff!.id;
    await this.mfa.stepUp(actorId, dto);
    const actor = await loadGrantActor(this.db, actorId);
    const staff = await this.db.staffUser.findFirst({
      where: { id, version: dto.version, passwordHash: null, status: "DISABLED" },
      select: {
        id: true,
        version: true,
        email: true,
        role: { include: { permissions: { include: { permission: true } } } }
      }
    });
    if (!staff) throw new BadRequestException("Invitation unavailable.");
    assertCanAssignRole(actor, staff.role);
    await this.invites.send(staff, actorId);
    return { sent: true };
  }
}
