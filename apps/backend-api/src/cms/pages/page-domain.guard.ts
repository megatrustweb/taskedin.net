import { Inject, Injectable, type CanActivate, type ExecutionContext } from "@nestjs/common";
import type { PagePurpose } from "@taskedin/database/client";
import type { StaffRequest } from "../../common/decorators/current-staff.decorator.js";
import { PrismaService } from "../../database/prisma.service.js";

export function hiddenPurposes(permissions: readonly string[]) {
  const hidden: PagePurpose[] = [];
  if (!permissions.includes("features.read")) hidden.push("FEATURE_DETAIL");
  if (!permissions.includes("blog.read")) hidden.push("BLOG_POST");
  return hidden;
}

@Injectable()
export class PageDomainGuard implements CanActivate {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<StaffRequest>();
    const id = request.params.id;
    if (!id) return true;
    const permissions = request.staff?.permissions ?? [];
    const operation = request.method === "GET" || request.method === "HEAD" ? "read" : "write";
    const allowed = (domain: string) => permissions.includes(domain + "." + operation);
    if (allowed("features") && allowed("blog")) return true;
    if (typeof id !== "string" || id.length > 64) return false;
    const page = await this.prisma.page.findUnique({ where: { id }, select: { purpose: true } });
    if (page?.purpose === "FEATURE_DETAIL") return allowed("features");
    if (page?.purpose === "BLOG_POST") return allowed("blog");
    return true;
  }
}
