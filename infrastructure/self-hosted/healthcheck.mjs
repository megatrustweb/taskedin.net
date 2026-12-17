import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";

const mode = process.argv[2];

function bounded(operation, milliseconds = 5000) {
  return Promise.race([
    operation,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("health check timeout")), milliseconds)
    )
  ]);
}

async function checkHttp(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error("unhealthy HTTP response");
  }
  await response.body?.cancel();
}

async function checkWorker() {
  const workerIsLive = readdirSync("/proc", { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^\d+$/.test(entry.name))
    .some((entry) => {
      try {
        const command = readFileSync(`/proc/${entry.name}/cmdline`, "utf8").replaceAll("\0", " ");
        return command.includes("tsx") && command.includes("src/index.ts");
      } catch {
        return false;
      }
    });
  if (!workerIsLive) throw new Error("worker process unavailable");
  const workerRequire = createRequire(
    new URL("../../apps/background-worker/package.json", import.meta.url)
  );
  const databaseRequire = createRequire(
    new URL("../../packages/database/package.json", import.meta.url)
  );
  const Redis = workerRequire("ioredis");
  const { PrismaClient } = databaseRequire("@taskedin/database/client");
  const redis = new Redis(process.env.REDIS_URL, {
    lazyConnect: true,
    connectTimeout: 1500,
    commandTimeout: 1500,
    maxRetriesPerRequest: 0,
    enableOfflineQueue: false
  });
  const prisma = new PrismaClient();
  try {
    await bounded(redis.connect());
    if ((await bounded(redis.ping())) !== "PONG") throw new Error("Redis unavailable");
    await bounded(prisma.$queryRawUnsafe("SELECT 1"));
  } finally {
    redis.disconnect();
    await bounded(prisma.$disconnect()).catch(() => undefined);
  }
}

try {
  if (mode === "http" && process.argv[3]) await checkHttp(process.argv[3]);
  else if (mode === "worker") await checkWorker();
  else process.exitCode = 64;
} catch {
  process.exitCode = 1;
}
