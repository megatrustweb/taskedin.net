import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

describe("development-loader OpenAPI contract", () => {
  it("generates Staff and Roles schemas through the tsx development loader", () => {
    const require = createRequire(import.meta.url);
    const tsxCli = require.resolve("tsx/cli");
    const applicationRoot = fileURLToPath(new URL("../", import.meta.url));
    const probe = `
      import { Test } from "@nestjs/testing";
      import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
      import { RolesController } from "./src/roles/roles.controller.ts";
      import { RolesService } from "./src/roles/roles.service.ts";
      import { StaffController } from "./src/staff/staff.controller.ts";
      import { StaffService } from "./src/staff/staff.service.ts";
      import { StaffRemovalService } from "./src/staff/staff-removal.service.ts";
      import { ConfigService } from "@nestjs/config";
      import { PrismaService } from "./src/database/prisma.service.ts";

      void (async () => {
        const moduleRef = await Test.createTestingModule({
          controllers: [RolesController, StaffController],
          providers: [
            { provide: RolesService, useValue: {} },
            { provide: ConfigService, useValue: {} },
            { provide: PrismaService, useValue: {} },
            { provide: StaffRemovalService, useValue: {} },
            { provide: StaffService, useValue: {} }
          ]
        }).compile();
        const app = moduleRef.createNestApplication();
        try {
          await app.init();
          const document = SwaggerModule.createDocument(
            app,
            new DocumentBuilder().setTitle("Development OpenAPI probe").build()
          );
          console.log("CREATE_ROLE_SCHEMA:" + JSON.stringify(document.components?.schemas?.CreateRoleDto));
          console.log("CREATE_STAFF_SCHEMA:" + JSON.stringify(document.components?.schemas?.CreateStaffDto));
        } finally {
          await app.close();
        }
      })().catch((error) => {
        console.error(error);
        process.exitCode = 1;
      });
    `;
    const result = spawnSync(process.execPath, [tsxCli, "--eval", probe], {
      cwd: applicationRoot,
      encoding: "utf8"
    });

    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain(
      'CREATE_ROLE_SCHEMA:{"type":"object","properties":{"nameAr":{"type":"string"'
    );
    expect(result.stdout).toContain(
      'CREATE_STAFF_SCHEMA:{"type":"object","properties":{"email":{"type":"string"'
    );
  }, 45_000);
});
