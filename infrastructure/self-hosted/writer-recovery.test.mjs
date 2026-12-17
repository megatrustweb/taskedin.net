import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const recoveryScript = fileURLToPath(new URL("./recover-staging-writers.sh", import.meta.url));
const linuxImage =
  process.env.TASKEDIN_RECOVERY_TEST_IMAGE ??
  "postgres:16.15-bookworm@sha256:bb3e1a57e5407e0a5280b4211980a5e537f4abd234a87014ac979849a78dd825";
const hasLinuxHarness =
  spawnSync("docker", ["image", "inspect", linuxImage], {
    encoding: "utf8"
  }).status === 0;
if (process.env.CI && !hasLinuxHarness) {
  throw new Error(
    `Writer recovery CI requires the Linux harness image ${linuxImage}. Pull it before running tests.`
  );
}
const linuxTest = hasLinuxHarness ? test : test.skip;
const validState = "taskedin-staging-writer-recovery-v1\napi\nworker\n";

const harness = String.raw`#!/bin/bash
set -Eeuo pipefail

mkdir -p /opt/taskedin/staging/releases/candidate/infrastructure/self-hosted
mkdir -p /etc/taskedin-staging /var/backups/taskedin-staging
chmod 755 /opt /opt/taskedin /opt/taskedin/staging /opt/taskedin/staging/releases
chmod 755 /opt/taskedin/staging/releases/candidate
chmod 755 /opt/taskedin/staging/releases/candidate/infrastructure
chmod 755 /opt/taskedin/staging/releases/candidate/infrastructure/self-hosted
chmod 700 /var/backups/taskedin-staging
printf 'services: {}\n' > /opt/taskedin/staging/releases/candidate/infrastructure/self-hosted/compose.yml
printf 'fixture\n' > /etc/taskedin-staging/compose.env
printf 'services: {}\n' > /etc/taskedin-staging/images.override.yml
chmod 600 /etc/taskedin-staging/compose.env /etc/taskedin-staging/images.override.yml
ln -s releases/candidate /opt/taskedin/staging/current
: > /var/backups/taskedin-staging/.lock
chmod 600 /var/backups/taskedin-staging/.lock

cat > /usr/bin/docker <<'DOCKER'
#!/bin/bash
set -Eeuo pipefail
calls=/var/backups/taskedin-staging/fake-docker.calls
if [[ "$1" == compose ]]; then
  shift
  while (( $# )); do
    case "$1" in
      start)
        shift
        printf 'start' >> "$calls"
        for service in "$@"; do printf ' %s' "$service" >> "$calls"; done
        printf '\n' >> "$calls"
        [[ "\${RECOVERY_START_FAIL:-0}" == 0 ]]
        exit
        ;;
      ps)
        service=\${!#}
        case "$service" in
          api) printf '%064d\n' 0 | tr 0 a ;;
          worker) printf '%064d\n' 0 | tr 0 b ;;
          *) exit 2 ;;
        esac
        exit
        ;;
    esac
    shift
  done
  exit 2
fi
if [[ "$1" == inspect ]]; then
  count_file=/var/backups/taskedin-staging/fake-health.count
  count=0
  [[ ! -f "$count_file" ]] || read -r count < "$count_file"
  count=$((count + 1))
  printf '%s\n' "$count" > "$count_file"
  if [[ "\${RECOVERY_HEALTH_MODE:-healthy}" == delayed && "$count" == 1 ]]; then
    [[ -f /var/backups/taskedin-staging/.writers.pending ]] &&
      : > /var/backups/taskedin-staging/observed-pending
    printf 'starting\n'
  else
    printf 'healthy\n'
  fi
  exit
fi
exit 2
DOCKER
chmod 755 /usr/bin/docker

state=/var/backups/taskedin-staging/.writers.pending
if [[ "\${RECOVERY_STATE_KIND:-file}" != absent ]]; then
  printf '%s' "$RECOVERY_STATE_BODY" > "$state.real"
  chmod "\${RECOVERY_STATE_MODE:-600}" "$state.real"
  case "\${RECOVERY_STATE_KIND:-file}" in
    file) mv "$state.real" "$state" ;;
    symlink) ln -s "$state.real" "$state" ;;
    hardlink) ln "$state.real" "$state" ;;
  esac
fi

if [[ "\${RECOVERY_RELEASE_KIND:-valid}" == outside ]]; then
  rm /opt/taskedin/staging/current
  mkdir -p /opt/taskedin/outside/infrastructure/self-hosted
  printf 'services: {}\n' > /opt/taskedin/outside/infrastructure/self-hosted/compose.yml
  ln -s /opt/taskedin/outside /opt/taskedin/staging/current
fi

set +e
case "\${RECOVERY_CALL_MODE:-systemd}" in
  systemd)
    output=$(/bin/bash /test/recover-staging-writers.sh 2>&1)
    status=$?
    ;;
  active-lock)
    (
      exec 8>>/var/backups/taskedin-staging/.lock
      flock 8
      sleep 20
    ) &
    lock_pid=$!
    sleep 0.2
    output=$(/bin/bash /test/recover-staging-writers.sh 2>&1)
    status=$?
    kill "$lock_pid" 2>/dev/null
    wait "$lock_pid" 2>/dev/null
    ;;
  inherited)
    exec 9>>/var/backups/taskedin-staging/.lock
    flock 9
    output=$(/bin/bash /test/recover-staging-writers.sh --backup-lock-fd 9 2>&1)
    status=$?
    ;;
  invalid-inherited)
    output=$(/bin/bash /test/recover-staging-writers.sh --backup-lock-fd 9 2>&1)
    status=$?
    ;;
esac
set -e

printf 'status=%s\n' "$status"
[[ -e "$state" || -L "$state" ]] && printf 'pending=1\n' || printf 'pending=0\n'
[[ -e /var/backups/taskedin-staging/observed-pending ]] &&
  printf 'observed_pending=1\n' || printf 'observed_pending=0\n'
[[ -e /var/backups/taskedin-staging/pwned ]] && printf 'pwned=1\n' || printf 'pwned=0\n'
if [[ -f /var/backups/taskedin-staging/fake-docker.calls ]]; then
  sed 's/^/call=/' /var/backups/taskedin-staging/fake-docker.calls
fi
printf 'output=%s\n' "\${output//$'\n'/ }"
`.replaceAll("\\${", "${");

function parseOutput(output) {
  const values = new Map();
  for (const line of output.trim().split(/\r?\n/u)) {
    const separator = line.indexOf("=");
    if (separator < 0) continue;
    const key = line.slice(0, separator);
    const value = line.slice(separator + 1);
    const existing = values.get(key);
    values.set(key, existing === undefined ? value : `${existing}\n${value}`);
  }
  return values;
}

function runRecovery(overrides = {}) {
  assert.equal(existsSync(recoveryScript), true, "recover-staging-writers.sh must exist");
  const fixture = mkdtempSync(join(tmpdir(), "taskedin-writer-recovery-"));
  const harnessPath = join(fixture, "harness.sh");
  const recoveryFixturePath = join(fixture, "recover-staging-writers.sh");
  writeFileSync(harnessPath, harness, { encoding: "utf8", mode: 0o755 });
  // Git can check out CRLF on Windows; Bash must exercise the same LF source as Linux.
  writeFileSync(
    recoveryFixturePath,
    readFileSync(recoveryScript, "utf8").replaceAll("\r\n", "\n"),
    {
      encoding: "utf8",
      mode: 0o755
    }
  );
  try {
    const result = spawnSync(
      "docker",
      [
        "run",
        "--rm",
        "--user",
        "0:0",
        "--env",
        `RECOVERY_STATE_BODY=${overrides.stateBody ?? validState}`,
        "--env",
        `RECOVERY_STATE_KIND=${overrides.stateKind ?? "file"}`,
        "--env",
        `RECOVERY_STATE_MODE=${overrides.stateMode ?? "600"}`,
        "--env",
        `RECOVERY_CALL_MODE=${overrides.callMode ?? "systemd"}`,
        "--env",
        `RECOVERY_HEALTH_MODE=${overrides.healthMode ?? "healthy"}`,
        "--env",
        `RECOVERY_START_FAIL=${overrides.startFail ?? "0"}`,
        "--env",
        `RECOVERY_RELEASE_KIND=${overrides.releaseKind ?? "valid"}`,
        "--mount",
        `type=bind,source=${recoveryFixturePath},target=/test/recover-staging-writers.sh,readonly`,
        "--mount",
        `type=bind,source=${harnessPath},target=/harness.sh,readonly`,
        "--entrypoint",
        "/bin/bash",
        linuxImage,
        "/harness.sh"
      ],
      { encoding: "utf8", timeout: 30_000 }
    );
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    return parseOutput(result.stdout);
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
}

linuxTest("recovery accepts only the exact versioned api worker state schema", () => {
  const valid = runRecovery();
  assert.equal(valid.get("status"), "0", valid.get("output"));
  assert.equal(valid.get("pending"), "0");
  assert.equal(valid.get("call"), "start api worker");

  for (const stateBody of [
    "taskedin-staging-writer-recovery-v2\napi\n",
    "taskedin-staging-writer-recovery-v1\napi\napi\n",
    "taskedin-staging-writer-recovery-v1\nworker\napi\n",
    "taskedin-staging-writer-recovery-v1\npostgres\n",
    "taskedin-staging-writer-recovery-v1\napi"
  ]) {
    const rejected = runRecovery({ stateBody });
    assert.equal(rejected.get("status"), "1", stateBody);
    assert.equal(rejected.get("pending"), "1", stateBody);
    assert.equal(rejected.has("call"), false, stateBody);
  }
});

linuxTest("recovery rejects unsafe ownership mode links duplicates and unknown services", () => {
  for (const options of [
    { stateMode: "644" },
    { stateKind: "symlink" },
    { stateKind: "hardlink" },
    {
      stateBody:
        "taskedin-staging-writer-recovery-v1\napi;touch /var/backups/taskedin-staging/pwned\n"
    }
  ]) {
    const rejected = runRecovery(options);
    assert.equal(rejected.get("status"), "1");
    assert.equal(rejected.get("pending"), "1");
    assert.equal(rejected.get("pwned"), "0");
    assert.equal(rejected.has("call"), false);
  }
});

linuxTest("recovery keeps pending state until every recorded service is healthy", () => {
  const delayed = runRecovery({ healthMode: "delayed" });
  assert.equal(delayed.get("status"), "0");
  assert.equal(delayed.get("observed_pending"), "1");
  assert.equal(delayed.get("pending"), "0");

  const failed = runRecovery({ startFail: "1" });
  assert.equal(failed.get("status"), "1");
  assert.equal(failed.get("pending"), "1");
});

linuxTest(
  "recovery defers to an active backup lock and accepts only its inherited descriptor",
  () => {
    const deferred = runRecovery({ callMode: "active-lock" });
    assert.equal(deferred.get("status"), "0");
    assert.equal(deferred.get("pending"), "1");
    assert.equal(deferred.has("call"), false);

    const inherited = runRecovery({ callMode: "inherited" });
    assert.equal(inherited.get("status"), "0");
    assert.equal(inherited.get("pending"), "0");
    assert.equal(inherited.get("call"), "start api worker");

    const invalid = runRecovery({ callMode: "invalid-inherited" });
    assert.equal(invalid.get("status"), "1");
    assert.equal(invalid.get("pending"), "1");
    assert.equal(invalid.has("call"), false);
  }
);

linuxTest("recovery is a no-op without pending state and never executes state text", () => {
  const absent = runRecovery({ stateKind: "absent" });
  assert.equal(absent.get("status"), "0");
  assert.equal(absent.get("pending"), "0");
  assert.equal(absent.has("call"), false);

  const injection = runRecovery({
    stateBody:
      "taskedin-staging-writer-recovery-v1\napi;touch /var/backups/taskedin-staging/pwned\n"
  });
  assert.equal(injection.get("status"), "1");
  assert.equal(injection.get("pwned"), "0");
});

linuxTest("recovery validates the active release and fixed compose project boundary", () => {
  const rejected = runRecovery({ releaseKind: "outside" });
  assert.equal(rejected.get("status"), "1");
  assert.equal(rejected.get("pending"), "1");
  assert.equal(rejected.has("call"), false);
});
