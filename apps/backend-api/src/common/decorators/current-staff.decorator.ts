import type { ExecutionContext } from "@nestjs/common";
import { createParamDecorator } from "@nestjs/common";
import type { AuthenticatedStaff as AuthenticatedStaffProfile } from "@taskedin/shared-types-validation";
import type { Request } from "express";

export type AuthenticatedStaff = AuthenticatedStaffProfile;

export interface StaffRequest extends Request {
  sessionExpiresAt?: string;
  sessionJti?: string;
  sessionRememberMe?: boolean;
  sessionTransport?: "bearer" | "cookie";
  staff?: AuthenticatedStaff;
}

export const CurrentStaff = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedStaff | undefined => {
    return ctx.switchToHttp().getRequest<StaffRequest>().staff;
  }
);
