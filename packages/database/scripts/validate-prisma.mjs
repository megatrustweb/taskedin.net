import { execSync } from "node:child_process";

process.env.DATABASE_URL ??=
  "postgresql://taskedin_dev:taskedin_dev_password@localhost:5432/taskedin_cms_dev?schema=public";

execSync("corepack pnpm exec prisma validate --schema prisma/schema.prisma", {
  stdio: "inherit",
  env: process.env,
  shell: true
});
