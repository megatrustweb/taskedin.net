/** Offline operation for trusted CMS operators. No connection to application startup. */
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { check, digest, hash, parseArgs, release, ReleaseError } from "./contract.mjs";
import { client, destination, replace, transaction } from "./database.mjs";
import { inspectPackage, portable, readSource } from "./source.mjs";
import { createDirectory, exportObjects, inspectObjects, manifest, storage } from "./objects.mjs";
import { project } from "./mapping.mjs";

const counts = (tables) =>
  Object.fromEntries(Object.entries(tables).map(([key, value]) => [key, value.length]));
const receipt = (state, sha) => {
  check(state.receipt === sha, "another-release-package-already-applied");
  return { alreadyApplied: true, manifestSha256: sha };
};

async function capture(db, options, env) {
  const { dir, profile } = options;
  const { definition, tables } = await readSource(db);
  const pkg = { release, profile, schema: definition.version, tables: portable(tables, profile) };
  inspectPackage(pkg, profile, definition);
  const source = storage(env, true);
  try {
    await createDirectory(dir);
    pkg.objects = await exportObjects(dir, pkg.tables.MediaFile, source);
    const latest = await readSource(db);
    check(
      digest(tables) === digest(latest.tables) && latest.definition.version === definition.version,
      "source-changed"
    );
    const json = JSON.stringify(pkg);
    await writeFile(join(dir, "content.json"), json, { flag: "wx", mode: 0o600 });
    return {
      profile,
      manifestSha256: hash(json),
      counts: counts(pkg.tables),
      assets: pkg.objects.length
    };
  } finally {
    source.close();
  }
}

async function transfer(db, options, env, target) {
  const { action, profile, dir, manifestSha256 } = options;
  const pkg = await manifest(dir, manifestSha256);
  const state = await transaction(db, false, destination);
  if (state.receipt) return receipt(state, manifestSha256);
  inspectPackage(pkg, profile, state);
  const prepared = project(pkg, state, env);
  const inventory = await inspectObjects(dir, pkg, target);
  const current = digest(state);
  const planSha256 = digest({
    current,
    manifestSha256,
    profile,
    storage: target.identity,
    inventory,
    target: prepared.tables.SiteSettings[0],
    database: new URL(env.DATABASE_URL).host,
    projected: digest(prepared)
  });
  const summary = {
    profile,
    manifestSha256,
    planSha256,
    counts: counts(prepared.tables),
    previous: counts(state.tables),
    protectedPolicies: prepared.retained,
    assets: pkg.objects.length,
    newAssets: inventory.missing.length,
    bytes: inventory.total,
    preserved: {
      staff: state.staff.length,
      linkedForms: state.submissions.length,
      linkedLeads: state.leads.length,
      metrics: state.metrics.length
    },
    retainedRoles: state.tables.Role.filter(
      (r) => !prepared.tables.Role.some((s) => s.key === r.key)
    ).length
  };
  if (action === "plan") return summary;
  check(options.planSha256 === planSha256, "stale-plan");
  // Do not expose database rows before every object has been verified in place.
  // New unreferenced objects after a failed transaction are safe for a reviewed retry.
  await inspectObjects(dir, pkg, target, true);
  return transaction(db, true, async (tx) => {
    const latest = await destination(tx);
    if (latest.receipt) return receipt(latest, manifestSha256);
    check(digest(latest) === current, "destination-changed");
    await replace(tx, prepared, { manifestSha256, planSha256, profile, release });
    return { ...summary, applied: true };
  });
}

async function main() {
  const env = process.env;
  const options = parseArgs(process.argv.slice(2), env);
  const db = client();
  let target;
  try {
    if (options.action === "export") return await capture(db, options, env);
    target = storage(env);
    return await transfer(db, options, env, target);
  } finally {
    target?.close();
    await db.$disconnect();
  }
}

try {
  console.log(JSON.stringify(await main()));
} catch (error) {
  const code =
    error instanceof ReleaseError
      ? error.message
      : /^(P\d{4}|E[A-Z]{2,20})$/u.test(error?.code)
        ? error.code
        : "operation-failed";
  console.error(JSON.stringify({ error: "CONTENT_RELEASE_FAILED", code }));
  process.exitCode = 1;
}
