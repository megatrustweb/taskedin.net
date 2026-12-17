import { execSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.DATABASE_URL ??=
  "postgresql://taskedin_dev:taskedin_dev_password@localhost:5432/taskedin_cms_dev?schema=public";

if (process.platform === "win32") {
  const shimDir = mkdtempSync(join(tmpdir(), "taskedin-pnpm-shim-"));
  writeFileSync(join(shimDir, "pnpm.cmd"), "@echo off\r\ncorepack pnpm %*\r\n");
  process.env.PATH = `${shimDir};${process.env.PATH ?? ""}`;
}

execSync("corepack pnpm exec prisma generate --schema prisma/schema.prisma", {
  stdio: "inherit",
  env: process.env,
  shell: true
});
