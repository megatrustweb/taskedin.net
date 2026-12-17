import assert from "node:assert/strict";

export function assertLoadedHeif(processMaps) {
  const paths = processMaps
    .split("\n")
    .map((line) => line.trim().split(/\s+/).at(-1))
    .filter((path) => /\/libheif\.so\./.test(path));
  assert.deepEqual(
    [...new Set(paths)],
    ["/usr/local/lib/libheif.so.1.23.6"],
    "libheif must be the pinned source build, without a system-library fallback"
  );
}
