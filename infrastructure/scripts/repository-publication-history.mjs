import { execFileSync } from "node:child_process";

const objectIdPattern = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u;
const limits = {
  trees: 10_000,
  treeBytes: 512 * 1024 * 1024,
  entries: 2_000_000,
  paths: 100_000,
  blobBytes: 2 * 1024 * 1024,
  documentationBytes: 64 * 1024 * 1024
};

function git(repositoryRoot, args, options = {}) {
  return execFileSync("git", args, {
    cwd: repositoryRoot,
    env: { ...process.env, GIT_NO_REPLACE_OBJECTS: "1" },
    maxBuffer: 16 * 1024 * 1024,
    ...options
  });
}

function documentationSizes(repositoryRoot, ids) {
  const lines = git(repositoryRoot, ["cat-file", "--batch-check"], {
    input: `${ids.join("\n")}\n`,
    encoding: "utf8"
  })
    .trimEnd()
    .split("\n");
  if (lines.length !== ids.length) throw new Error("Invalid historical blob metadata");
  let total = 0;
  const sizes = lines.map((line, index) => {
    const [id, type, sizeText] = line.split(" ");
    const size = Number(sizeText);
    if (id !== ids[index] || type !== "blob" || !Number.isSafeInteger(size) || size < 0) {
      throw new Error("Invalid historical blob metadata");
    }
    total += size;
    if (size > limits.blobBytes || total > limits.documentationBytes) {
      throw new Error("Historical documentation exceeds the publication scan size limit");
    }
    return size;
  });
  return { sizes, total };
}

function inspectDocumentation(repositoryRoot, documents, checkContent) {
  const ids = [...documents.keys()];
  if (ids.length === 0) return [];
  const { sizes, total } = documentationSizes(repositoryRoot, ids);
  const bytes = git(repositoryRoot, ["cat-file", "--batch"], {
    input: `${ids.join("\n")}\n`,
    maxBuffer: total + ids.length * 128 + 1
  });
  const failures = [];
  let offset = 0;
  ids.forEach((id, index) => {
    const end = bytes.indexOf(10, offset);
    const expected = `${id} blob ${sizes[index]}`;
    if (end < 0 || bytes.toString("ascii", offset, end) !== expected) {
      throw new Error("Invalid historical documentation batch");
    }
    offset = end + 1;
    const contents = bytes.toString("utf8", offset, offset + sizes[index]);
    offset += sizes[index];
    if (bytes[offset++] !== 10) throw new Error("Incomplete historical documentation blob");
    for (const path of documents.get(id)) {
      failures.push(
        ...checkContent(path, contents).map(
          (reason) => `Historical documentation ${id} (${path}): ${reason}`
        )
      );
    }
  });
  if (offset !== bytes.length) throw new Error("Unexpected historical documentation batch data");
  return failures;
}

export function inspectPublicationHistory(repositoryRoot, policy) {
  if (
    git(repositoryRoot, ["rev-parse", "--is-shallow-repository"], { encoding: "utf8" }).trim() !==
    "false"
  ) {
    throw new Error("Publication history checks require complete, non-shallow history");
  }
  const trees = new Set(
    git(repositoryRoot, ["log", "--format=%T", "--no-color", "HEAD", "--"], {
      encoding: "utf8"
    })
      .trimEnd()
      .split("\n")
  );
  if (trees.size > limits.trees || [...trees].some((id) => !objectIdPattern.test(id))) {
    throw new Error("Historical trees exceed the publication scan limit or are invalid");
  }
  const forbidden = new Set();
  const paths = new Set();
  const documents = new Map();
  let treeBytes = 0;
  let entries = 0;
  for (const tree of trees) {
    const bytes = git(repositoryRoot, ["ls-tree", "-r", "-z", "--full-tree", tree]);
    treeBytes += bytes.length;
    if (treeBytes > limits.treeBytes)
      throw new Error("Historical trees exceed the scan size limit");
    for (const entry of bytes.toString("utf8").split("\0").filter(Boolean)) {
      if (++entries > limits.entries)
        throw new Error("Historical paths exceed the scan entry limit");
      const separator = entry.indexOf("\t");
      const [, type, id] = entry.slice(0, separator).split(" ");
      if (separator < 0 || !objectIdPattern.test(id))
        throw new Error("Invalid historical tree entry");
      const path = entry.slice(separator + 1);
      paths.add(path);
      if (paths.size > limits.paths) throw new Error("Historical paths exceed the scan path limit");
      if (policy.isForbiddenPublicationPath(path)) forbidden.add(path);
      else if (type === "blob" && policy.isApprovedDocumentationPath(path)) {
        if (!documents.has(id)) documents.set(id, new Set());
        documents.get(id).add(path);
      }
    }
  }
  return [
    ...[...forbidden].sort().map((path) => `Forbidden historical publication path: ${path}`),
    ...inspectDocumentation(repositoryRoot, documents, policy.findUnsafeDocumentationContent)
  ];
}
