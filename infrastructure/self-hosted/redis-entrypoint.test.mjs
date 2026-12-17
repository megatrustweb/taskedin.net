import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const scriptUrl = new URL("redis-entrypoint.sh", import.meta.url);
const script = readFileSync(scriptUrl, "utf8");

test("Redis entrypoint is valid POSIX shell", () => {
  const result = spawnSync("sh", ["-n", fileURLToPath(scriptUrl)], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
});

test("Redis entrypoint fails closed without exposing absent or malformed credentials", () => {
  assert.match(script, /^umask 077$/m);
  assert.match(script, /"\$\{#password\}" -ne 64/);
  assert.match(script, /\*\[!0-9a-f\]\*/);
  assert.match(script, /redis entrypoint: invalid configuration/);
  assert.doesNotMatch(script, /echo[^\n]*REDIS_PASSWORD|set -x|printenv/);
  for (const password of [undefined, "A".repeat(64), "a".repeat(63), "g".repeat(64)]) {
    const env = {};
    if (password !== undefined) env.REDIS_PASSWORD = password;
    const result = spawnSync("sh", [fileURLToPath(scriptUrl)], { encoding: "utf8", env });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr, "redis entrypoint: invalid configuration\n");
    if (password) assert.doesNotMatch(result.stderr, new RegExp(password));
  }
});

test("Redis entrypoint writes a private config and delegates privilege dropping", () => {
  assert.match(script, /config_dir=\/run\/taskedin-redis/);
  assert.match(script, /config_path=\$config_dir\/redis\.conf/);
  assert.match(script, /chmod 0600 "\$config_path"/);
  assert.match(script, /chown redis:redis "\$config_dir" "\$config_path"/);
  assert.match(
    script,
    /exec \/usr\/local\/bin\/docker-entrypoint\.sh redis-server "\$config_path"/
  );
  assert.doesNotMatch(script, /--requirepass|redis-server\s+--/);
});
