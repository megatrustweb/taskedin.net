import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function artifact(name) {
  return readFileSync(new URL(name, import.meta.url), "utf8");
}

test("systemd backup and recovery use the independent operations release", () => {
  const backupService = artifact("taskedin-staging-backup.service");
  const recoveryService = artifact("taskedin-staging-writer-recovery.service");
  const recoveryTimer = artifact("taskedin-staging-writer-recovery.timer");
  const operations = "/opt/taskedin/staging/operations/current/infrastructure/self-hosted";
  for (const service of [backupService, recoveryService]) {
    assert.match(service, /^Requires=docker\.service local-fs\.target$/m);
    assert.match(service, /^After=docker\.service local-fs\.target$/m);
    assert.match(
      service,
      /^ConditionPathIsSymbolicLink=\/opt\/taskedin\/staging\/operations\/current$/m
    );
    assert.match(service, /^User=root$/m);
    assert.match(service, /^UMask=0077$/m);
    assert.match(service, /^StandardError=null$/m);
    assert.match(service, /^ProtectSystem=strict$/m);
    assert.deepEqual(service.match(/^ReadWritePaths=.*$/gm), [
      "ReadWritePaths=/var/backups/taskedin-staging"
    ]);
    assert.doesNotMatch(service, /^EnvironmentFile=/m);
    assert.doesNotMatch(service, /\/opt\/taskedin\/staging\/current\/infrastructure/);
  }
  assert.match(
    backupService,
    new RegExp(`^ExecStart=/bin/bash ${operations}/backup-staging\\.sh$`, "m")
  );
  assert.match(
    backupService,
    new RegExp(`^ExecStopPost=/bin/bash ${operations}/recover-staging-writers\\.sh$`, "m")
  );
  assert.match(backupService, /^TimeoutStartSec=20min$/m);
  assert.match(backupService, /^TimeoutStopSec=5min$/m);
  assert.match(backupService, /^KillMode=mixed$/m);
  assert.match(
    recoveryService,
    new RegExp(`^ExecStart=/bin/bash ${operations}/recover-staging-writers\\.sh$`, "m")
  );
  assert.match(recoveryService, /^TimeoutStartSec=5min$/m);
  assert.match(recoveryTimer, /^OnBootSec=2min$/m);
  assert.match(recoveryTimer, /^OnUnitActiveSec=1min$/m);
  assert.match(recoveryTimer, /^AccuracySec=10s$/m);
  assert.match(recoveryTimer, /^Unit=taskedin-staging-writer-recovery\.service$/m);
  assert.match(recoveryTimer, /^WantedBy=timers\.target$/m);
  assert.doesNotMatch(recoveryTimer, /taskedin-staging-backup/);
});
