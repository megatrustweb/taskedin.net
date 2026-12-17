import { describe, it, expect, vi } from "vitest";
import type { ExecutionContext } from "@nestjs/common";
import type { PrismaService } from "../../database/prisma.service.js";
import { hiddenPurposes, PageDomainGuard } from "./page-domain.guard.js";

describe("editorial separation", () => {
  it("limits list and picker data to visible collections", () => {
    expect(hiddenPurposes(["pages.read"])).toEqual(["FEATURE_DETAIL", "BLOG_POST"]);
    expect(hiddenPurposes(["features.read"])).toEqual(["BLOG_POST"]);
    expect(hiddenPurposes(["blog.read"])).toEqual(["FEATURE_DETAIL"]);
  });
  it.each([
    ["BLOG_POST", "blog"],
    ["FEATURE_DETAIL", "features"]
  ])("protects %s page and section URLs", async (purpose, domain) => {
    const guard = new PageDomainGuard({
      page: { findUnique: vi.fn().mockResolvedValue({ purpose }) }
    } as unknown as PrismaService);
    const check = (method: string, permissions: string[]) =>
      guard.canActivate({
        switchToHttp: () => ({
          getRequest: () => ({ method, params: { id: "item" }, staff: { permissions } })
        })
      } as unknown as ExecutionContext);
    expect(await check("GET", ["pages.read"])).toBe(false);
    expect(await check("GET", [domain + ".read"])).toBe(true);
    expect(await check("PATCH", ["pages.write", "page_builder.write", domain + ".read"])).toBe(
      false
    );
    expect(await check("PATCH", [domain + ".write"])).toBe(true);
  });
});
