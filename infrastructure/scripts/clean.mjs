import { rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../../", import.meta.url));
const paths = ["dist", "coverage", ".turbo", ".next"];

await Promise.all(
  paths.map((relativePath) => rm(join(root, relativePath), { force: true, recursive: true }))
);
