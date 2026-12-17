#!/bin/bash
# Installed with the immutable operations release. Run only through the root systemd unit.
# Failed pairs remain private for operator inspection; only complete pairs expire.
set -Eeuo pipefail
umask 077
export PATH=/usr/sbin:/usr/bin:/sbin:/bin LC_ALL=C
exec 2>/dev/null
readonly backup_root=/var/backups/taskedin-staging
readonly releases=/opt/taskedin/staging/releases
readonly current=/opt/taskedin/staging/current
readonly operations_releases=/opt/taskedin/staging/operations/releases
readonly operations_current=/opt/taskedin/staging/operations/current
readonly config=/etc/taskedin-staging
readonly pending_state="$backup_root/.writers.pending"
destination= media_container= media_image= created_identity= active_pid= recovery=
pending_temp= pending_temp_identity=
previously_running=()
recovery_needed=0
recovery_attempted=0
writer_deadline=0
complete=0

fail() { printf '%s\n' 'Taskedin staging backup failed; inspect private backup state.'; exit 1; }
secure_path() {
  local path=$1 mode owner links
  [[ ! -L "$path" && -e "$path" ]] || return 1
  IFS=: read -r owner mode links < <(stat -c '%u:%a:%h' -- "$path")
  [[ "$owner" == 0 ]] && (( (8#$mode & 0022) == 0 )) || return 1
  [[ -d "$path" || ( -f "$path" && "$links" == 1 ) ]] || return 1
  [[ "$(realpath -e -- "$path")" == "$path" ]]
}
private_file() {
  secure_path "$1" && [[ -f "$1" ]] || return 1
  [[ "$(stat -c '%a' -- "$1")" == 600 || "$(stat -c '%a' -- "$1")" == 400 ]]
}
owned_destination() {
  [[ -n "$destination" && "$destination" == "$backup_root/"* ]] || return 1
  secure_path "$backup_root" && secure_path "$destination" || return 1
  [[ "$(stat -c '%d:%i' -- "$destination")" == "$created_identity" ]]
}
owned_pending_temp() {
  [[ -n "$pending_temp" && "$pending_temp" == "$backup_root/.writers.pending.tmp."* ]] || return 1
  secure_path "$pending_temp" || return 1
  [[ "$(stat -c '%d:%i' -- "$pending_temp")" == "$pending_temp_identity" ]]
}
# Bash's builtin wait is interrupted by trapped signals; foreground commands are not.
# Explicit stdin duplication also preserves piped dumps and Python heredocs in the child.
run_bounded() {
  local limit=$1 status=0
  shift
  timeout --kill-after=10s "$limit" "$@" <&0 &
  active_pid=$!
  wait "$active_pid" || status=$?
  active_pid=
  return "$status"
}
run_writer_bounded() {
  local remaining=$((writer_deadline - SECONDS))
  (( remaining > 0 )) || return 124
  run_bounded "${remaining}s" "$@"
}
compose() { run_bounded 120s "${compose_args[@]}" "$@"; }
write_pending_writers() {
  case "$#:$1:${2-}" in
    1:api:|1:worker:|2:api:worker) ;;
    *) return 1 ;;
  esac
  [[ ! -e "$pending_state" && ! -L "$pending_state" ]] || return 1
  pending_temp=$(mktemp --tmpdir="$backup_root" .writers.pending.tmp.XXXXXX)
  pending_temp_identity=$(stat -c '%d:%i' -- "$pending_temp")
  chmod 600 -- "$pending_temp"
  {
    printf '%s\n' taskedin-staging-writer-recovery-v1
    printf '%s\n' "$@"
  } > "$pending_temp"
  private_file "$pending_temp" || return 1
  sync -f "$pending_temp"
  mv -T -- "$pending_temp" "$pending_state"
  pending_temp=
  pending_temp_identity=
  sync -f "$backup_root"
  private_file "$pending_state"
}
recover_services() {
  (( recovery_needed )) || return 0
  recovery_attempted=1
  run_bounded 310s "$recovery" --backup-lock-fd 9 >/dev/null || return 1
  recovery_needed=0
}
cleanup() {
  local status=$?
  trap - EXIT
  trap '' INT TERM
  set +e
  if [[ -n "$active_pid" ]]; then
    # GNU timeout forwards TERM to its command group and escalates after 10 seconds.
    kill -TERM "$active_pid" 2>/dev/null
    wait "$active_pid" 2>/dev/null
    active_pid=
  fi
  if [[ -n "$media_container" ]]; then
    timeout --kill-after=5s 15s docker container rm -f -- "$media_container" >/dev/null
  fi
  if owned_pending_temp; then
    rm -- "$pending_temp"
  fi
  if (( recovery_needed && ! recovery_attempted )); then
    recover_services || status=1
  elif (( recovery_needed )); then
    status=1
  fi
  if (( ! complete )) && owned_destination; then
    printf '%s\n' 'Incomplete pair; do not restore. Operator review required.' > "$destination/FAILED"
  fi
  if (( status != 0 )); then
    printf '%s\n' 'Taskedin staging backup failed; check service state and private failed pair.'
  fi
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

[[ $# == 0 ]] && (( EUID == 0 )) || fail
for command in chmod docker flock mktemp mv python3 realpath rm sha256sum stat sync timeout; do
  command -v "$command" >/dev/null || fail
done
for path in /opt /opt/taskedin /opt/taskedin/staging "$releases" \
  /opt/taskedin/staging/operations "$operations_releases" /etc "$config" /var /var/backups; do
  secure_path "$path" || fail
done
[[ -L "$current" && "$(stat -c '%u' -- "$current")" == 0 ]] || fail
release=$(realpath -e -- "$current")
[[ "$release" == "$releases/"* && "${release#"$releases/"}" != */* ]] || fail
for path in "$release" "$release/infrastructure" "$release/infrastructure/self-hosted" \
  "$release/infrastructure/self-hosted/compose.yml" "$release/release-manifest.json" \
  "$config/images.override.yml"; do
  secure_path "$path" || fail
done
[[ -L "$operations_current" && "$(stat -c '%u' -- "$operations_current")" == 0 ]] || fail
operations_release=$(realpath -e -- "$operations_current")
[[ "$operations_release" == "$operations_releases/"* && \
  "${operations_release#"$operations_releases/"}" != */* ]] || fail
for path in "$operations_release" "$operations_release/infrastructure" \
  "$operations_release/infrastructure/self-hosted" \
  "$operations_release/infrastructure/self-hosted/recover-staging-writers.sh"; do
  secure_path "$path" || fail
done
recovery="$operations_release/infrastructure/self-hosted/recover-staging-writers.sh"
private_file "$config/compose.env" || fail
compose_args=(docker compose --project-name taskedin-staging \
  --env-file /etc/taskedin-staging/compose.env \
  -f "$release/infrastructure/self-hosted/compose.yml" -f /etc/taskedin-staging/images.override.yml)

[[ -e "$backup_root" || -L "$backup_root" ]] || mkdir --mode=700 -- "$backup_root"
secure_path "$backup_root" && [[ "$(stat -c '%a' -- "$backup_root")" == 700 ]] || fail
if [[ -e "$backup_root/.lock" || -L "$backup_root/.lock" ]]; then
  private_file "$backup_root/.lock" || fail
fi
exec 9>>"$backup_root/.lock"
flock -n 9 || fail
[[ ! -e "$pending_state" && ! -L "$pending_state" ]] || fail
timestamp=$(date -u +%Y%m%dT%H%M%SZ)
destination="$backup_root/$timestamp"
[[ ! -e "$destination" && ! -L "$destination" ]] || fail
mkdir -- "$destination"
created_identity=$(stat -c '%d:%i' -- "$destination")
owned_destination || fail
printf '%s\n' 'Incomplete pair; do not restore. Operator review required.' > "$destination/FAILED"
sync -f "$destination/FAILED"
sync -f "$destination"

# Preserve only a schema-validated nonsecret manifest; never render Compose config.
run_bounded 30s python3 - "$release/release-manifest.json" "$destination/release-manifest.json" <<'PY'
import json, re, sys
with open(sys.argv[1], encoding='utf-8') as source:
    data = json.load(source)
fields = {'sourceCommit': 40, 'runtimeBuildCommit': 40,
          'sourceArchiveSha256': 64, 'runtimeArchiveSha256': 64}
assert set(data) == set(fields) | {'images'}
for key, length in fields.items():
    assert re.fullmatch('[0-9a-f]{%d}' % length, data[key])
assert set(data['images']) == {'api', 'public', 'admin', 'worker', 'bootstrap'}
for service, image in data['images'].items():
    assert set(image) == {'tag', 'id'}
    assert re.fullmatch('taskedin-staging/' + service + r':[0-9a-f]{7,40}', image['tag'])
    assert re.fullmatch(r'sha256:[0-9a-f]{64}', image['id'])
with open(sys.argv[2], 'x', encoding='utf-8') as target:
    json.dump(data, target, sort_keys=True)
PY

for service in api public admin worker; do
  container=$(compose ps -a -q "$service")
  [[ "$container" =~ ^[0-9a-f]{12,64}$ ]] || fail
  image_id=$(docker inspect --format '{{.Image}}' "$container")
  [[ "$image_id" =~ ^sha256:[0-9a-f]{64}$ ]] || fail
  printf '%s\t%s\n' "$service" "$image_id" >> "$destination/runtime-images.tsv"
  if [[ "$service" == api ]]; then
    media_image=$image_id
    [[ "$(docker inspect --format '{{range .Mounts}}{{if eq .Destination "/var/lib/taskedin/media"}}{{.Name}}{{end}}{{end}}' "$container")" == taskedin-staging_media-data ]] || fail
  fi
done
[[ "$(docker volume inspect --format '{{index .Labels "com.docker.compose.project"}}:{{index .Labels "com.docker.compose.volume"}}' taskedin-staging_media-data)" == taskedin-staging:media-data ]] || fail
running=$(compose ps --status running --services)
for service in api worker; do
  if [[ $'\n'"$running"$'\n' == *$'\n'"$service"$'\n'* ]]; then
    previously_running+=("$service")
  fi
done
writer_deadline=$((SECONDS + 600))
if (( ${#previously_running[@]} )); then
  recovery_needed=1
  write_pending_writers "${previously_running[@]}"
  run_writer_bounded "${compose_args[@]}" stop --timeout 60 "${previously_running[@]}" >/dev/null
fi

run_writer_bounded "${compose_args[@]}" exec -T --user postgres postgres \
  pg_dump -h /var/run/postgresql -U postgres -d taskedin_staging -Fc > "$destination/database.dump"
[[ -s "$destination/database.dump" ]] || fail
run_writer_bounded "${compose_args[@]}" exec -T --user postgres postgres \
  pg_restore --list < "$destination/database.dump" >/dev/null
helper_name="taskedin-staging-backup-media-$timestamp"
if run_writer_bounded docker container inspect "$helper_name" >/dev/null 2>&1; then fail; fi
media_container=$helper_name
run_writer_bounded docker run --rm --pull never --network none --read-only --user 0:0 \
  --name "$media_container" --cap-drop ALL --cap-add DAC_READ_SEARCH --security-opt no-new-privileges:true \
  --memory 256m --cpus 0.5 --pids-limit 32 --log-driver none \
  --mount type=volume,source=taskedin-staging_media-data,target=/media,readonly \
  --entrypoint /bin/tar "$media_image" -C /media -cf - . > "$destination/media.tar"
media_container=
[[ -s "$destination/media.tar" ]] || fail

validate_pair() {
  run_writer_bounded python3 - "$destination" <<'PY'
import json, pathlib, sys, tarfile
root = pathlib.Path(sys.argv[1])
count = total = 0
with tarfile.open(root / 'media.tar', 'r:') as archive:
    for member in archive:
        path = pathlib.PurePosixPath(member.name)
        assert not path.is_absolute() and '..' not in path.parts
        assert not any(ord(c) < 32 or ord(c) == 127 for c in member.name)
        assert '\\' not in member.name
        assert member.isfile() or member.isdir()
        if member.isfile():
            count += 1
            total += member.size
with (root / 'metadata.json').open('x', encoding='utf-8') as target:
    json.dump({'format': 1, 'utc': root.name, 'mediaFileCount': count,
               'mediaBytes': total, 'databaseDumpBytes': (root / 'database.dump').stat().st_size}, target)
PY
}
validate_pair
cd -- "$destination"
run_writer_bounded sha256sum database.dump media.tar release-manifest.json runtime-images.tsv metadata.json > checksums.sha256
cd -- "$release"
recover_services
printf '%s\n' 'taskedin-staging-paired-backup-v1' > "$destination/.complete.tmp"
sync -f "$destination/.complete.tmp"
private_file "$destination/FAILED" || fail
mv -T -- "$destination/.complete.tmp" "$destination/FAILED"
sync -f "$destination"
trap '' INT TERM
mv -- "$destination/FAILED" "$destination/COMPLETE"
complete=1
trap 'exit 130' INT
trap 'exit 143' TERM

# Only flat, root-private, tool-owned complete pairs qualify for automatic expiry.
run_bounded 60s python3 - "$backup_root" <<'PY'
import pathlib, re, shutil, stat, sys
root = pathlib.Path(sys.argv[1])
assert root.resolve() == root and not root.is_symlink()
assert root.stat().st_uid == 0 and stat.S_IMODE(root.stat().st_mode) == 0o700
assert shutil.rmtree.avoids_symlink_attacks
expected = {'database.dump', 'media.tar', 'release-manifest.json', 'runtime-images.tsv',
            'metadata.json', 'checksums.sha256', 'COMPLETE'}
def owned_pair(path):
    info = path.lstat()
    if stat.S_ISLNK(info.st_mode) or not stat.S_ISDIR(info.st_mode):
        return False
    if info.st_uid != 0 or stat.S_IMODE(info.st_mode) != 0o700 or info.st_dev != root.stat().st_dev:
        return False
    if {entry.name for entry in path.iterdir()} != expected:
        return False
    for entry in path.iterdir():
        info = entry.lstat()
        if not stat.S_ISREG(info.st_mode) or info.st_uid != 0 or info.st_nlink != 1:
            return False
        if stat.S_IMODE(info.st_mode) != 0o600 or info.st_dev != root.stat().st_dev:
            return False
    return (path / 'COMPLETE').read_bytes() == b'taskedin-staging-paired-backup-v1\n'
complete = sorted((path for path in root.iterdir()
                   if re.fullmatch(r'[0-9]{8}T[0-9]{6}Z', path.name) and owned_pair(path)), reverse=True)
for path in complete[7:]:
    if owned_pair(path):
        shutil.rmtree(path)
PY
printf '%s\n' 'Taskedin staging paired backup complete; seven-pair retention applied.'
