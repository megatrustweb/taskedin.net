import "reflect-metadata";

import { METHOD_METADATA, PATH_METADATA } from "@nestjs/common/constants.js";
import { MODULE_METADATA } from "@nestjs/common/constants.js";
import { describe, expect, it } from "vitest";

import { PublicCustomCodeController } from "../public/public-custom-code.controller.js";
import { PublicCustomCodeService } from "../public/public-custom-code.service.js";
import { PublicModule } from "../public/public.module.js";
import { CmsModule } from "./cms.module.js";

function controllerRoutes(controller: { prototype: object }): string[] {
  const base = String(Reflect.getMetadata(PATH_METADATA, controller) ?? "");
  return Object.getOwnPropertyNames(controller.prototype)
    .filter((name) => name !== "constructor")
    .flatMap((name) => {
      const handler = controller.prototype[name as keyof object];
      if (
        typeof handler !== "function" ||
        Reflect.getMetadata(METHOD_METADATA, handler) === undefined
      ) {
        return [];
      }
      const path = String(Reflect.getMetadata(PATH_METADATA, handler) ?? "");
      const segments = [base, path].flatMap((part) => part.split("/")).filter(Boolean);
      return [`/${segments.join("/")}`];
    });
}

describe("CMS Admin route surface", () => {
  it("contains Blocks, Templates, Popups, Pages, and Sections without Widget administration routes", () => {
    const controllers = (Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, CmsModule) ??
      []) as Array<{
      prototype: object;
    }>;
    const routes = controllers.flatMap(controllerRoutes);

    expect(routes).toEqual(
      expect.arrayContaining([
        "/cms/blocks",
        "/cms/templates",
        "/cms/popups",
        "/cms/popups/types",
        "/cms/popups/types/:kind",
        "/cms/popups/check-target-conflicts",
        "/cms/popups/:id/activate",
        "/cms/popups/:id/reset-dismissal",
        "/cms/pages"
      ])
    );
    expect(routes.some((path) => path.startsWith("/cms/widgets"))).toBe(false);
    expect(routes.some((path) => /\/cms\/pages\/.*\/widgets/.test(path))).toBe(false);
  });

  it("registers the focused public custom-code source route and service", () => {
    const controllers = (Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, PublicModule) ??
      []) as Array<{ prototype: object }>;
    const providers = (Reflect.getMetadata(MODULE_METADATA.PROVIDERS, PublicModule) ??
      []) as unknown[];

    expect(controllers).toContain(PublicCustomCodeController);
    expect(providers).toContain(PublicCustomCodeService);
    expect(controllers.flatMap(controllerRoutes)).toContain("/public/custom-code/:pageWidgetId");
  });
});
