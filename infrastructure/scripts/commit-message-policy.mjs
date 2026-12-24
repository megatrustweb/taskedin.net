import { execFileSync } from "node:child_process";
import console from "node:console";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

export const DEFAULT_MAX_SUBJECT_LENGTH = 100;
export const COMMIT_TYPES = Object.freeze([
  "feat",
  "fix",
  "perf",
  "refactor",
  "test",
  "docs",
  "build",
  "ci",
  "chore",
  "revert",
  "merge"
]);
export const COMMIT_SCOPES = Object.freeze([
  "public",
  "admin",
  "api",
  "worker",
  "database",
  "cms",
  "media",
  "auth",
  "infra",
  "deploy",
  "deps",
  "repo",
  "security",
  "qa",
  "operations"
]);
const imperativeVerbs = new Set(
  `add adjust align allow apply archive avoid bind block bound build bump
cache check clarify clean compile configure consolidate constrain copy correct cover create deduplicate
defer delete deploy detect disable display document drop enable enforce ensure exclude
explain export extend extract fail filter fix flush generate guard handle harden hide
ignore implement import improve include initialize install integrate isolate keep limit load
lock make map merge migrate move normalize omit optimize parse pass pin
prepare preserve prevent promote protect publish read rebuild record recover redirect reduce
refactor refresh register reject release remove rename render repair replace require reserve
reset resolve respect restore retain retry return reuse revert rotate route run
sanitize save scope secure select separate serialize serve set show simplify skip
sort split stabilize standardize stop stream strip support sync test track trim
unify update upgrade use validate verify wait wire wrap write`.split(/\s+/u)
);

function validateMaximum(maxLength) {
  if (!Number.isSafeInteger(maxLength) || maxLength < 20 || maxLength > 200) {
    throw new Error("Commit subject maximum length must be an integer between 20 and 200.");
  }
}

// Release operators can supply comma- or newline-separated private names outside Git.
// Match literal text only, never an executable pattern, and never print the list.
const normalize = (value) => value.normalize("NFKC").toLowerCase();
const restrictedTerms = (process.env.PUBLICATION_RESTRICTED_TERMS ?? "")
  .split(/[,\r\n]/u)
  .map((term) => normalize(term.trim()))
  .filter(Boolean);

export function containsRestrictedTerm(text) {
  if (!restrictedTerms.length) return false;
  const normalized = normalize(text);
  return restrictedTerms.some((term) => normalized.includes(term));
}

export function containsPrivateContext(text) {
  return (
    containsRestrictedTerm(text) ||
    /\b(?:private|personal|workflow|automation|workspace|operator|coding)[ -](?:instructions?|preferences|prompts?|playbooks?|rules?)\b/iu.test(
      text
    ) ||
    /\b(?:autonomous|automated)[ -]coding\b/iu.test(text) ||
    /\b(?:use|invoke)\s+[\w-]+:[\w-]+-(?:plans?|workflows?|playbooks?)\b/iu.test(text) ||
    /\b(?!README\.md\b)[A-Z][A-Z0-9_-]+\.md\b/u.test(text)
  );
}

export function validateCommitTitle(subject, { maxLength = DEFAULT_MAX_SUBJECT_LENGTH } = {}) {
  validateMaximum(maxLength);
  if (typeof subject !== "string" || subject.length === 0) return ["Commit title is required."];
  if (subject.length > maxLength)
    return [`Commit title exceeds the ${maxLength}-character subject limit.`];
  const match = /^([a-z]+)(?:\(([a-z]+)\))?(!)?: ([\x20-\x7e]+)$/u.exec(subject);
  if (!match)
    return ["Commit title must use lowercase type(scope): imperative English description."];
  const [, type, scope, , description] = match;
  const failures = [];
  if (
    containsPrivateContext(description) ||
    /(?:^|[\s/(])\.[a-z][\w-]*[ /](?:progress|sessions?|prompts?|notes|plans?)\b/iu.test(
      description
    )
  ) {
    failures.push("Commit description contains private automation context.");
  }
  if (!COMMIT_TYPES.includes(type)) failures.push(`Unsupported commit type: ${type}.`);
  if (scope && !COMMIT_SCOPES.includes(scope)) failures.push(`Unsupported commit scope: ${scope}.`);
  if (
    description.trim() !== description ||
    /\s{2}/u.test(description) ||
    /[.!?]$/u.test(description)
  ) {
    failures.push("Commit description must use single spaces and omit terminal punctuation.");
  }
  const action = /^([a-z]+) \S/u.exec(description)?.[1];
  if (!imperativeVerbs.has(action)) {
    failures.push(
      "Commit description must start with a lowercase imperative English verb and an object."
    );
  }
  return failures;
}

export function readCommitTitles({ repositoryRoot, range } = {}) {
  if (
    range !== undefined &&
    (typeof range !== "string" ||
      !/^[a-z0-9_@][a-z0-9_./@^~{}-]*$/iu.test(range) ||
      range.length > 512)
  ) {
    throw new Error("Invalid Git revision range; pass one revision or a base..head range.");
  }
  const args = ["log", "--format=%H%x00%s%x00", "--no-show-signature", "--no-decorate"];
  if (range === undefined) args.push("-1");
  args.push("--end-of-options", range ?? "HEAD", "--");
  let output;
  try {
    output = execFileSync("git", args, {
      cwd: repositoryRoot,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"]
    });
  } catch {
    throw new Error("Unable to read the Git revision range; verify the revisions exist locally.");
  }
  const records = output.split("\0");
  const commits = [];
  for (let index = 0; index < records.length - 1; index += 2) {
    const commit = records[index].trim();
    if (!/^[a-f0-9]{40,64}$/u.test(commit))
      throw new Error("Git returned an invalid commit record.");
    commits.push({ commit, subject: records[index + 1] });
  }
  return commits;
}

export function evaluateCommitTitles(commits, options) {
  return commits.flatMap(({ commit, subject }) =>
    validateCommitTitle(subject, options).map((reason) => `${commit.slice(0, 12)}: ${reason}`)
  );
}

function main() {
  const args = process.argv.slice(2);
  const options = { repositoryRoot: resolve(dirname(fileURLToPath(import.meta.url)), "../..") };
  for (let index = 0; index < args.length; index += 1) {
    const key = {
      "--root": "repositoryRoot",
      "--range": "range",
      "--file": "file",
      "--max-length": "maximum"
    }[args[index]];
    if (
      !key ||
      args[index + 1] === undefined ||
      (Object.hasOwn(options, key) && key !== "repositoryRoot")
    ) {
      throw new Error(
        "Usage: commit-message-policy.mjs [--root <repository>] [--range <revision-range> | --file <message-file>] [--max-length <20-200>]"
      );
    }
    options[key] = args[++index];
  }
  if (options.file && options.range)
    throw new Error("Choose either a commit message file or a Git range.");
  const maxLength =
    options.maximum === undefined ? DEFAULT_MAX_SUBJECT_LENGTH : Number(options.maximum);
  validateMaximum(maxLength);
  const commits = options.file
    ? [
        {
          commit: "message-file",
          subject: readFileSync(resolve(options.file), "utf8").split(/\r?\n/u)[0]
        }
      ]
    : readCommitTitles({ repositoryRoot: resolve(options.repositoryRoot), range: options.range });
  const failures = evaluateCommitTitles(commits, { maxLength });
  if (failures.length) {
    console.error(failures.join("\n"));
    process.exitCode = 1;
  } else
    console.log(
      `Commit title policy passed (${commits.length} commit${commits.length === 1 ? "" : "s"}).`
    );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Commit title policy failed.");
    process.exitCode = 1;
  }
}
