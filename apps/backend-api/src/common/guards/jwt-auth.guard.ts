import type { CanActivate, ExecutionContext } from "@nestjs/common";
import { Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Reflector } from "@nestjs/core";
import { toAuthenticatedStaff } from "../authenticated-staff.js";
import { PrismaService } from "../../database/prisma.service.js";
import { IS_PUBLIC_KEY } from "../decorators/permissions.decorator.js";
import type { StaffRequest } from "../decorators/current-staff.decorator.js";
import { ADMIN_SESSION_COOKIE, readCookieValue } from "../../auth/auth-session.js";
import { SessionRevocationStore } from "../../auth/session-revocation.store.js";
import { registerSession, sessionDigest } from "../../system-security/session-registration.js";

interface JwtPayload {
  sub: string;
  email: string;
  sv?: number;
  rm?: boolean;
  exp?: number;
  jti?: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(JwtService)
    private readonly jwtService: JwtService,
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(Reflector)
    private readonly reflector: Reflector,
    @Inject(SessionRevocationStore)
    private readonly revocations: SessionRevocationStore
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass()
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<StaffRequest>();
    const header = request.headers.authorization;
    const bearerToken = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : undefined;
    const token = bearerToken ?? readCookieValue(request.headers.cookie, ADMIN_SESSION_COOKIE);
    if (!token) {
      throw new UnauthorizedException("Authentication required.");
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException("Authentication required.");
    }
    if (!payload.jti || !payload.exp) throw new UnauthorizedException("Authentication required.");
    const tokenDigest = sessionDigest(payload.jti);
    const staff = await this.prisma.staffUser.findUnique({
      where: { id: payload.sub },
      include: {
        sessions: { where: { tokenDigest }, select: { revokedAt: true } },
        mfa: { select: { enabledAt: true } },
        role: {
          include: {
            permissions: { include: { permission: true } }
          }
        }
      }
    });

    if (
      !staff ||
      staff.status !== "ACTIVE" ||
      payload.sv !== staff.sessionVersion ||
      !payload.jti ||
      !payload.exp
    ) {
      throw new UnauthorizedException("Authentication required.");
    }
    if (await this.revocations.isRevoked(payload.jti)) {
      throw new UnauthorizedException("Authentication required.");
    }
    if (staff.sessions?.[0]?.revokedAt) throw new UnauthorizedException("Authentication required.");
    // Register signed pre-upgrade cookies on first use. Once MFA is enabled, reject
    // any session which was not issued through the checked login path.
    if (staff.sessions?.length === 0) {
      if (staff.mfa?.enabledAt) throw new UnauthorizedException("Authentication required.");
      await registerSession(this.prisma, {
        staffId: staff.id,
        tokenDigest,
        sessionVersion: staff.sessionVersion,
        persistent: payload.rm === true,
        expiresAt: new Date(payload.exp * 1000)
      });
    }

    request.staff = toAuthenticatedStaff(staff);
    request.sessionExpiresAt = new Date(payload.exp * 1000).toISOString();
    request.sessionJti = payload.jti;
    request.sessionRememberMe = payload.rm === true;
    request.sessionTransport = bearerToken ? "bearer" : "cookie";

    return true;
  }
}
