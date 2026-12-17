import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { isAbsolute, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { PrismaClient } from "@taskedin/database/client";
import { createMediaStorage } from "@taskedin/media";

import {
  applyContentSyncPlan,
  type ApplyPrismaClient,
  type ApplyTransaction
} from "./apply-plan.js";
import { canonicalStringify } from "./canonical.js";
import type { NaturalKey, SyncPlanV1 } from "./contracts.js";
import { createDryRunPlan } from "./dry-run.js";
import { exportContentPackage } from "./export-package.js";
import { buildMigrationFingerprint, buildSemanticFingerprintReport } from "./fingerprint.js";
import { stageMedia } from "./media-stage.js";
import { readContentArchive } from "./package-archive.js";
import { loadSourceSnapshot } from "./prisma-snapshot.js";

type ExportCommand = { command: "export"; outputPath: string; sourceCommit?: string };
type DryRunCommand = { command: "dry-run"; packagePath: string; planOutputPath: string };
type ApplyCommand = {
  command: "apply";
  packagePath: string;
  planPath: string;
  confirmPackageSha256: string;
  confirmPlanSha256: string;
};
type FingerprintCommand = { command: "fingerprint"; packagePath?: string };
export type CmsContentSyncCommand =
  | ExportCommand
  | DryRunCommand
  | ApplyCommand
  | FingerprintCommand;

const HASH_PATTERN = /^[a-f0-9]{64}$/u;

const optionsMap = (args: readonly string[], allowed: ReadonlySet<string>) => {
  const result = new Map<string, string>();
  for (let index = 0; index < args.length; index += 2) {
    const option = args[index];
    const value = args[index + 1];
    if (!option?.startsWith("--") || !allowed.has(option)) {
      throw new Error(`Unknown option: ${option ?? "<missing>"}`);
    }
    if (!value || value.startsWith("--")) throw new Error(`Option ${option} requires a value`);
    if (result.has(option)) throw new Error(`Duplicate option: ${option}`);
    result.set(option, value);
  }
  return result;
};

const required = (options: ReadonlyMap<string, string>, name: string) => {
  const value = options.get(name);
  if (!value) throw new Error(`Required option is missing: ${name}`);
  return value;
};

const absolutePath = (value: string, name: string) => {
  if (!isAbsolute(value)) throw new Error(`${name} must be an absolute path`);
  return resolve(value);
};

const confirmedHash = (value: string, name: string) => {
  if (!HASH_PATTERN.test(value)) throw new Error(`${name} must be a lowercase SHA-256 value`);
  return value;
};

export const parseCmsContentSyncArguments = (args: readonly string[]): CmsContentSyncCommand => {
  const [command, ...rest] = args;
  if (!command) throw new Error("A CMS content sync command is required");
  if (command === "export") {
    const options = optionsMap(rest, new Set(["--output", "--source-commit"]));
    return {
      command,
      outputPath: absolutePath(required(options, "--output"), "--output"),
      ...(options.get("--source-commit") ? { sourceCommit: options.get("--source-commit")! } : {})
    };
  }
  if (command === "dry-run") {
    const options = optionsMap(rest, new Set(["--package", "--plan-output"]));
    return {
      command,
      packagePath: absolutePath(required(options, "--package"), "--package"),
      planOutputPath: absolutePath(required(options, "--plan-output"), "--plan-output")
    };
  }
  if (command === "apply") {
    const options = optionsMap(
      rest,
      new Set(["--package", "--plan", "--confirm-package-sha", "--confirm-plan-sha"])
    );
    return {
      command,
      packagePath: absolutePath(required(options, "--package"), "--package"),
      planPath: absolutePath(required(options, "--plan"), "--plan"),
      confirmPackageSha256: confirmedHash(
        required(options, "--confirm-package-sha"),
        "--confirm-package-sha"
      ),
      confirmPlanSha256: confirmedHash(
        required(options, "--confirm-plan-sha"),
        "--confirm-plan-sha"
      )
    };
  }
  if (command === "fingerprint") {
    const options = optionsMap(rest, new Set(["--package"]));
    const packagePath = options.get("--package");
    return {
      command,
      ...(packagePath ? { packagePath: absolutePath(packagePath, "--package") } : {})
    };
  }
  throw new Error(`Unknown command: ${command}`);
};

export interface CmsContentSyncRuntime {
  execute(command: CmsContentSyncCommand): Promise<Record<string, unknown>>;
}

export interface CmsContentSyncIo {
  stdout(value: string): void;
  stderr(value: string): void;
}

const assertNewOutputPath = (path: string) => {
  if (existsSync(path)) throw new Error(`Output path already exists: ${path}`);
};

const readPlan = async (path: string): Promise<SyncPlanV1> => {
  const value = JSON.parse(await readFile(path, "utf8")) as Partial<SyncPlanV1>;
  if (
    value.formatVersion !== 1 ||
    !value.packageSha256 ||
    !value.planSha256 ||
    !Array.isArray(value.operations) ||
    !Array.isArray(value.mediaActions) ||
    !Array.isArray(value.deletes)
  ) {
    throw new Error("Invalid CMS content sync plan file");
  }
  return value as SyncPlanV1;
};

const gitCommit = () =>
  execFileSync("git", ["rev-parse", "HEAD"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"]
  }).trim();

export class DefaultCmsContentSyncRuntime implements CmsContentSyncRuntime {
  async execute(command: CmsContentSyncCommand): Promise<Record<string, unknown>> {
    const prisma = new PrismaClient();
    try {
      await prisma.$connect();
      if (command.command === "export") {
        assertNewOutputPath(command.outputPath);
        const snapshot = await loadSourceSnapshot(prisma);
        const summary = await exportContentPackage({
          snapshot,
          mediaStorage: createMediaStorage(),
          outputPath: command.outputPath,
          sourceCommit: command.sourceCommit ?? gitCommit(),
          sourceMigrationFingerprint: await buildMigrationFingerprint(prisma)
        });
        return {
          status: "exported",
          packageSha256: summary.sha256,
          size: summary.size,
          memberCount: summary.members.length
        };
      }
      if (command.command === "dry-run") {
        assertNewOutputPath(command.planOutputPath);
        const archive = await readContentArchive(command.packagePath);
        const plan = await createDryRunPlan({
          package: archive,
          targetSnapshot: await loadSourceSnapshot(prisma),
          targetMigrationFingerprint: await buildMigrationFingerprint(prisma),
          targetMediaStorage: createMediaStorage()
        });
        await writeFile(command.planOutputPath, `${canonicalStringify(plan)}\n`, {
          flag: "wx",
          mode: 0o600
        });
        return {
          status: "planned",
          packageSha256: plan.packageSha256,
          planSha256: plan.planSha256,
          inserts: [...plan.operations, ...plan.mediaActions].filter(
            ({ action }) => action === "insert"
          ).length,
          updates: [...plan.operations, ...plan.mediaActions].filter(
            ({ action }) => action === "update"
          ).length,
          unchanged: [...plan.operations, ...plan.mediaActions].filter(
            ({ action }) => action === "noop"
          ).length,
          preserved: plan.operations.filter(({ action }) => action === "preserve").length,
          deletes: plan.deletes.length
        };
      }
      if (command.command === "apply") {
        const archive = await readContentArchive(command.packagePath);
        const plan = await readPlan(command.planPath);
        const uploadDirectory = process.env.MEDIA_LOCAL_UPLOAD_DIR;
        if (!uploadDirectory) throw new Error("MEDIA_LOCAL_UPLOAD_DIR is required for apply");
        const stagedMedia = await stageMedia({
          localUploadDir: uploadDirectory,
          packageSha256: archive.archiveSha256,
          media: (archive.records.media ?? []).map((record) => {
            const storageKey = String(record.data.storageKey);
            const bytes = archive.media.get(`media/${storageKey}`);
            if (!bytes) throw new Error(`Package media bytes are missing: ${record.naturalKey}`);
            return {
              storageKey,
              bytes,
              size: Number(record.data.fileSize),
              sha256: String(record.data.sha256)
            };
          })
        });
        const result = await applyContentSyncPlan({
          package: archive,
          plan,
          prisma: prisma as unknown as ApplyPrismaClient,
          stagedMedia,
          loadCurrentSnapshot: (transaction: ApplyTransaction) =>
            loadSourceSnapshot(transaction as unknown as PrismaClient),
          currentMigrationFingerprint: await buildMigrationFingerprint(prisma),
          expectedPackageSha256: command.confirmPackageSha256,
          expectedPlanSha256: command.confirmPlanSha256
        });
        return { status: "applied", ...result };
      }
      const selection = command.packagePath
        ? {
            naturalKeys: (await readContentArchive(command.packagePath)).manifest
              .selectedNaturalKeys as readonly NaturalKey[]
          }
        : {};
      const report = await buildSemanticFingerprintReport(prisma, selection);
      return { status: "fingerprinted", ...report };
    } finally {
      await prisma.$disconnect();
    }
  }
}

export const runCmsContentSyncCli = async (
  args: readonly string[],
  runtime: CmsContentSyncRuntime = new DefaultCmsContentSyncRuntime(),
  io: CmsContentSyncIo = { stdout: console.log, stderr: console.error }
): Promise<number> => {
  try {
    const command = parseCmsContentSyncArguments(args);
    const summary = await runtime.execute(command);
    io.stdout(JSON.stringify(summary));
    return 0;
  } catch {
    io.stderr(JSON.stringify({ status: "error", code: "CMS_CONTENT_SYNC_FAILED" }));
    return 1;
  }
};

const isDirectRun =
  process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (isDirectRun) process.exitCode = await runCmsContentSyncCli(process.argv.slice(2));
