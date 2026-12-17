import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

function artifact(name) {
  try {
    return readFileSync(new URL(name, import.meta.url), "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return "";
    throw error;
  }
}

// Structural deployment contracts only; live backup/restore is a controller gate.
test("backup cannot select another project, envfile or release layout", () => {
  const shell = artifact("backup-staging.sh");
  for (const required of [
    "/opt/taskedin/staging/current",
    "/opt/taskedin/staging/releases",
    "/opt/taskedin/staging/operations/current",
    "/opt/taskedin/staging/operations/releases",
    "/etc/taskedin-staging/compose.env",
    "/etc/taskedin-staging/images.override.yml",
    "--project-name taskedin-staging",
    "infrastructure/self-hosted/compose.yml",
    "realpath -e"
  ])
    assert.ok(shell.includes(required), `Missing boundary: ${required}`);
  assert.doesNotMatch(shell, /\b(?:eval|source)\s|docker compose (?:up|build|pull)|config --/);
  assert.doesNotMatch(shell, /--project-directory/);
});

test("backup rejects unsafe storage and serializes all runs before writing a pair", () => {
  const shell = artifact("backup-staging.sh");
  assert.match(shell, /set -Eeuo pipefail/);
  assert.match(shell, /umask 077/);
  assert.match(shell, /EUID == 0/);
  assert.match(shell, /flock -n 9/);
  assert.ok(shell.indexOf("flock -n 9") < shell.indexOf('mkdir -- "$destination"'));
  assert.match(shell, /%Y%m%dT%H%M%SZ/);
  assert.match(shell, /stat -c '%u:%a:%h'/);
  assert.match(shell, /\[\[ ! -L/);
});

test("backup publishes the exact durable writer state before stopping recorded writers", () => {
  const shell = artifact("backup-staging.sh");
  assert.match(shell, /for service in api worker/);
  assert.match(shell, /ps --status running --services/);
  assert.match(shell, /previously_running\+=\("\$service"\)/);
  assert.match(shell, /write_pending_writers\(\)/);
  assert.match(shell, /taskedin-staging-writer-recovery-v1/);
  assert.match(shell, /mktemp .*\.writers\.pending\.tmp/);
  assert.match(shell, /chmod 600/);
  assert.match(shell, /sync -f/);
  assert.match(shell, /mv -T/);
  assert.match(shell, /recovery=.*recover-staging-writers\.sh/);
  assert.match(shell, /"\$recovery" --backup-lock-fd 9/);
  assert.match(shell, /trap cleanup EXIT/);
  assert.match(shell, /trap 'exit 130' INT/);
  assert.match(shell, /trap 'exit 143' TERM/);
  assert.match(shell, /stop --timeout 60 "\$\{previously_running\[@\]\}"/);
  assert.match(shell, /wait "\$active_pid"/);
  assert.match(shell, /kill -TERM "\$active_pid"/);
  const publication = shell.indexOf('write_pending_writers "${previously_running[@]}"');
  const stop = shell.indexOf('stop --timeout 60 "${previously_running[@]}"');
  const completion = shell.indexOf('mv -- "$destination/FAILED" "$destination/COMPLETE"');
  const recovery = shell.lastIndexOf("recover_services");
  assert.ok(publication > shell.indexOf("ps --status running --services"));
  assert.ok(publication < stop);
  assert.ok(recovery > stop && recovery < completion);
  assert.doesNotMatch(shell, /resume_services|start "\$service"/);
  assert.doesNotMatch(shell, /\b(?:up|restart)\s+-d|\bstop\s+(?:postgres|redis)|\bdown\b/);
});

test("all stopped-writer work shares one cumulative 600 second deadline", () => {
  const shell = artifact("backup-staging.sh");
  assert.match(shell, /writer_deadline=\$\(\(SECONDS \+ 600\)\)/);
  assert.match(shell, /run_writer_bounded\(\)/);
  assert.match(shell, /remaining=\$\(\(writer_deadline - SECONDS\)\)/);
  assert.match(shell, /run_bounded "\$\{remaining\}s" "\$@"/);
  assert.match(shell, /run_writer_bounded "\$\{compose_args\[@\]\}" stop --timeout 60/);
  assert.match(
    shell,
    /run_writer_bounded "\$\{compose_args\[@\]\}" exec -T --user postgres postgres/
  );
  assert.match(
    shell,
    /run_writer_bounded "\$\{compose_args\[@\]\}" exec -T --user postgres postgres[\s\\]+pg_restore/
  );
  assert.match(shell, /run_writer_bounded docker run --rm --pull never/);
  assert.match(shell, /run_writer_bounded python3 - "\$destination"/);
  assert.match(shell, /run_writer_bounded sha256sum database\.dump media\.tar/);
  assert.doesNotMatch(
    shell,
    /run_bounded (?:900|300)s .*?(?:pg_dump|docker run|python3|sha256sum)/
  );
});

test("pair uses private PG socket and immutable existing image with read-only media", () => {
  const shell = artifact("backup-staging.sh");
  assert.match(shell, /pg_dump -h \/var\/run\/postgresql -U postgres -d taskedin_staging -Fc/);
  assert.match(shell, /pg_restore --list/);
  assert.match(shell, /docker inspect --format '\{\{\.Image\}\}'/);
  assert.match(shell, /docker run --rm --pull never --network none --read-only --user 0:0/);
  assert.match(shell, /--cap-drop ALL --cap-add DAC_READ_SEARCH/);
  assert.match(shell, /type=volume,source=taskedin-staging_media-data,target=\/media,readonly/);
  assert.match(shell, /--entrypoint \/bin\/tar "\$media_image" -C \/media -cf - \./);
  assert.match(shell, /tarfile\.open/);
  assert.match(shell, /member\.isfile\(\) or member\.isdir\(\)/);
  assert.doesNotMatch(
    shell,
    /PGPASSWORD|--password|--volumes-from|\/var\/run\/docker\.sock|--env-file.*docker run/
  );
});

test("completion follows validation and resumption, retention only deletes owned complete pairs", () => {
  const shell = artifact("backup-staging.sh");
  const completion = shell.indexOf('mv -- "$destination/FAILED" "$destination/COMPLETE"');
  assert.ok(completion > shell.indexOf("pg_restore --list") && completion > 0);
  assert.ok(completion > shell.indexOf("validate_pair"));
  assert.ok(completion > shell.lastIndexOf("recover_services\n"));
  assert.match(shell, /taskedin-staging-paired-backup-v1/);
  assert.match(shell, /complete\[7:\]/);
  assert.match(shell, /stat\.S_ISLNK/);
  assert.match(shell, /st_uid != 0/);
  assert.match(shell, /st_nlink != 1/);
  assert.match(shell, /shutil\.rmtree/);
  assert.match(shell, /FAILED/);
});

test("a failed marker survives main-process death until atomic completion", () => {
  const shell = artifact("backup-staging.sh");
  const destinationOwned = shell.indexOf("owned_destination || fail");
  const failedMarker = shell.lastIndexOf(`> "$destination/FAILED"`);
  const writerState = shell.indexOf('write_pending_writers "${previously_running[@]}"');
  const recovery = shell.lastIndexOf("recover_services\n");
  const completeTemp = shell.indexOf(`> "$destination/.complete.tmp"`);
  const replaceFailed = shell.indexOf(
    'mv -T -- "$destination/.complete.tmp" "$destination/FAILED"'
  );
  const promoteComplete = shell.indexOf('mv -- "$destination/FAILED" "$destination/COMPLETE"');

  assert.ok(destinationOwned >= 0 && destinationOwned < failedMarker);
  assert.ok(failedMarker < writerState);
  assert.ok(recovery < completeTemp && completeTemp < replaceFailed);
  assert.ok(replaceFailed < promoteComplete);
  assert.doesNotMatch(shell, /rm .*destination\/FAILED/);
});

function pythonBlock(index) {
  return [...artifact("backup-staging.sh").matchAll(/<<'PY'\r?\n([\s\S]*?)\r?\nPY/g)][index][1];
}

function python(code, ...args) {
  const result = spawnSync(
    process.platform === "win32" ? "python" : "python3",
    ["-c", code, ...args],
    {
      encoding: "utf8",
      timeout: 10_000
    }
  );
  assert.ifError(result.error);
  return result;
}

test("embedded Python validators compile without invoking operational commands", () => {
  for (let index = 0; index < 3; index++) {
    const result = python(
      "import sys; compile(sys.argv[1], '<backup-validator>', 'exec')",
      pythonBlock(index)
    );
    assert.equal(result.status, 0, result.stderr);
  }
});

test("manifest validation refuses extra secret fields and preserves the approved schema", () => {
  const fixture = mkdtempSync(join(tmpdir(), "taskedin-backup-manifest-"));
  try {
    const source = join(fixture, "manifest.json");
    const target = join(fixture, "copy.json");
    const manifest = {
      sourceCommit: "a".repeat(40),
      runtimeBuildCommit: "b".repeat(40),
      sourceArchiveSha256: "c".repeat(64),
      runtimeArchiveSha256: "d".repeat(64),
      images: Object.fromEntries(
        ["api", "public", "admin", "worker", "bootstrap"].map((service) => [
          service,
          { tag: `taskedin-staging/${service}:eee0a78`, id: `sha256:${"e".repeat(64)}` }
        ])
      )
    };
    writeFileSync(source, JSON.stringify({ ...manifest, password: "synthetic-fixture" }));
    assert.notEqual(python(pythonBlock(0), source, target).status, 0);
    writeFileSync(source, JSON.stringify(manifest));
    const result = python(pythonBlock(0), source, target);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(readFileSync(target, "utf8")), manifest);
    assert.equal(result.stdout, "");
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});

test("tar validator accepts media counts but rejects traversal, links and device members", () => {
  const setup = `import io, pathlib, sys, tarfile
root = pathlib.Path(sys.argv[1])
(root / 'database.dump').write_bytes(b'fixture')
with tarfile.open(root / 'media.tar', 'w:') as archive:
    member = tarfile.TarInfo(sys.argv[2])
    member.type = sys.argv[3].encode()
    member.linkname = '/outside' if member.issym() or member.islnk() else ''
    member.size = 4 if member.isfile() else 0
    archive.addfile(member, io.BytesIO(b'data') if member.isfile() else None)
`;
  for (const [name, type, valid] of [
    ["./images/example.png", "0", true],
    ["../outside", "0", false],
    ["/absolute", "0", false],
    ["./link", "2", false],
    ["./hardlink", "1", false],
    ["./device", "3", false],
    ["./bad\nname", "0", false]
  ]) {
    const fixture = mkdtempSync(join(tmpdir(), "taskedin-backup-tar-"));
    try {
      const result = python(setup + pythonBlock(1), fixture, name, type);
      assert.equal(result.status === 0, valid, `${name}: ${result.stderr}`);
      if (valid) {
        const metadata = JSON.parse(readFileSync(join(fixture, "metadata.json"), "utf8"));
        assert.equal(metadata.mediaFileCount, 1);
        assert.equal(metadata.mediaBytes, 4);
      }
      assert.equal(result.stdout, "");
    } finally {
      rmSync(fixture, { recursive: true, force: true });
    }
  }
});

test(
  "TERM and INT interrupt capture promptly and resume only the original writers",
  {
    skip:
      process.platform === "win32"
        ? "Requires Linux process groups; Git Bash background fork fails with 0xC0000142"
        : false
  },
  () => {
    const shell = artifact("backup-staging.sh");
    const preflight = shell
      .slice(0, shell.indexOf("[[ $# == 0 ]]"))
      .replace("exec 2>/dev/null", "");
    const captureCommand = shell.match(/^([^\n]*)"\$\{compose_args\[@\]\}" exec -T/m)[1];
    const bash = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "/bin/bash";
    for (const [signal, writers, code] of [
      ["TERM", "api worker", 143],
      ["INT", "worker", 130]
    ]) {
      // Real production traps and capture supervision; only the recovery boundary is replaced.
      const fixture = `${preflight}
exec 3>&1
recover_services() {
  for service in "\${previously_running[@]}"; do printf 'resumed:%s\\n' "$service" >&3; done
  recovery_needed=0
}
previously_running=(${writers})
recovery_needed=1
recovery_attempted=0
writer_deadline=$((SECONDS + 600))
parent=$$
(sleep 0.2; kill -${signal} "$parent") &
${captureCommand}sleep 4
`;
      const started = performance.now();
      const result = spawnSync(bash, ["-c", fixture], { encoding: "utf8", timeout: 8_000 });
      assert.equal(result.error?.code, undefined, `${result.error?.message}: ${result.stderr}`);
      assert.equal(result.status, code, result.stderr);
      assert.deepEqual(
        result.stdout.match(/resumed:\w+/g),
        writers.split(" ").map((writer) => `resumed:${writer}`)
      );
      assert.ok(
        performance.now() - started < 2500,
        `${signal} recovery waited for the foreground capture`
      );
    }
  }
);
