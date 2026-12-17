import assert from "node:assert/strict";
import test from "node:test";
import { controllerTestCommand } from "./test-staging-controller.mjs";

test("Linux runs the POSIX controller tests using the system Python", () => {
  assert.deepEqual(controllerTestCommand("linux", "/workspace"), {
    binary: "python3",
    args: ["-B", "-m", "unittest", "discover", "-s", "infrastructure/self-hosted/cd/tests", "-v"]
  });
});

test("Windows explicitly selects Ubuntu and safely converts the C drive checkout", () => {
  const result = controllerTestCommand("win32", "C:\\work tree\\cms");
  assert.equal(result.binary, "wsl.exe");
  assert.deepEqual(result.args.slice(0, 7), [
    "-d",
    "Ubuntu",
    "--cd",
    "/mnt/c/work tree/cms",
    "--",
    "python3",
    "-B"
  ]);
});

test("Windows rejects paths which cannot be mapped safely to WSL", () => {
  assert.throws(() => controllerTestCommand("win32", "\\\\server\\share"), /drive/i);
});
