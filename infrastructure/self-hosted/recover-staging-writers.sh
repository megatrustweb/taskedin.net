#!/bin/bash
# Installed in the independent operations release. Invoked only by root systemd units
# or by backup-staging.sh with its inherited serialization-lock descriptor.
set -Eeuo pipefail
umask 077
export PATH=/usr/sbin:/usr/bin:/sbin:/bin LC_ALL=C
exec 2>/dev/null

readonly backup_root=/var/backups/taskedin-staging
readonly pending_state="$backup_root/.writers.pending"
readonly backup_lock="$backup_root/.lock"
readonly releases=/opt/taskedin/staging/releases
readonly current=/opt/taskedin/staging/current
readonly config=/etc/taskedin-staging

fail() {
  printf '%s\n' 'Taskedin staging writer recovery failed; inspect private recovery state.'
  exit 1
}

secure_path() {
  local path=$1 mode owner links
  [[ ! -L "$path" && -e "$path" ]] || return 1
  IFS=: read -r owner mode links < <(stat -c '%u:%a:%h' -- "$path")
  [[ "$owner" == 0 ]] && (( (8#$mode & 0022) == 0 )) || return 1
  [[ -d "$path" || ( -f "$path" && "$links" == 1 ) ]] || return 1
  [[ "$(realpath -e -- "$path")" == "$path" ]]
}

private_file() {
  secure_path "$1" && [[ -f "$1" && "$(stat -c '%a' -- "$1")" == 600 ]]
}

descriptor_matches_file() {
  local descriptor=$1 path=$2
  [[ "$descriptor" == 9 && -e "/proc/self/fd/$descriptor" ]] || return 1
  [[ "$(stat -Lc '%d:%i' -- "/proc/self/fd/$descriptor")" == "$(stat -c '%d:%i' -- "$path")" ]]
}

run_bounded() {
  local limit=$1
  shift
  timeout --kill-after=10s "$limit" "$@"
}

[[ "$EUID" == 0 ]] || fail
for command in docker flock realpath stat tail timeout sleep sync rm; do
  command -v "$command" >/dev/null || fail
done

if [[ ! -e "$pending_state" && ! -L "$pending_state" ]]; then
  printf '%s\n' 'Taskedin staging writer recovery: no pending state.'
  exit 0
fi

for path in /var /var/backups "$backup_root" "$backup_lock"; do
  secure_path "$path" || fail
done
[[ "$(stat -c '%a' -- "$backup_root")" == 700 ]] || fail
private_file "$backup_lock" || fail

if (( $# == 0 )); then
  exec 8>>"$backup_lock"
  [[ "$(stat -Lc '%d:%i' -- /proc/self/fd/8)" == "$(stat -c '%d:%i' -- "$backup_lock")" ]] || fail
  if ! flock -n 8; then
    printf '%s\n' 'Taskedin staging writer recovery deferred while backup is active.'
    exit 0
  fi
elif (( $# == 2 )) && [[ "$1" == --backup-lock-fd && "$2" == 9 ]]; then
  descriptor_matches_file "$2" "$backup_lock" || fail
  flock -n "$2" || fail
else
  fail
fi

private_file "$pending_state" || fail
readonly state_identity=$(stat -c '%d:%i' -- "$pending_state")
[[ -z "$(tail -c 1 -- "$pending_state")" ]] || fail
mapfile -t state_lines < "$pending_state"
(( ${#state_lines[@]} == 2 || ${#state_lines[@]} == 3 )) || fail
[[ "${state_lines[0]}" == taskedin-staging-writer-recovery-v1 ]] || fail

services=()
case "${#state_lines[@]}:${state_lines[1]}:${state_lines[2]-}" in
  2:api:)
    services=(api)
    ;;
  2:worker:)
    services=(worker)
    ;;
  3:api:worker)
    services=(api worker)
    ;;
  *)
    fail
    ;;
esac

for path in /opt /opt/taskedin /opt/taskedin/staging "$releases" /etc "$config"; do
  secure_path "$path" || fail
done
[[ -L "$current" && "$(stat -c '%u' -- "$current")" == 0 ]] || fail
release=$(realpath -e -- "$current")
[[ "$release" == "$releases/"* && "${release#"$releases/"}" != */* ]] || fail
for path in "$release" "$release/infrastructure" "$release/infrastructure/self-hosted" \
  "$release/infrastructure/self-hosted/compose.yml" "$config/images.override.yml"; do
  secure_path "$path" || fail
done
private_file "$config/compose.env" || fail

compose_args=(docker compose --project-name taskedin-staging \
  --env-file /etc/taskedin-staging/compose.env \
  -f "$release/infrastructure/self-hosted/compose.yml" \
  -f /etc/taskedin-staging/images.override.yml)
compose() { run_bounded 120s "${compose_args[@]}" "$@"; }

compose start "${services[@]}" >/dev/null || fail
containers=()
for service in "${services[@]}"; do
  container=$(compose ps -a -q "$service") || fail
  [[ "$container" =~ ^[0-9a-f]{64}$ ]] || fail
  containers+=("$container")
done

readonly health_deadline=$((SECONDS + 300))
while true; do
  all_healthy=1
  for container in "${containers[@]}"; do
    health=$(run_bounded 15s docker inspect --format '{{.State.Health.Status}}' "$container") || fail
    case "$health" in
      healthy) ;;
      starting) all_healthy=0 ;;
      *) fail ;;
    esac
  done
  (( all_healthy )) && break
  (( SECONDS < health_deadline )) || fail
  sleep 1
done

private_file "$pending_state" || fail
[[ "$(stat -c '%d:%i' -- "$pending_state")" == "$state_identity" ]] || fail
rm -- "$pending_state"
sync -f "$backup_root"
printf '%s\n' 'Taskedin staging writer recovery complete.'
