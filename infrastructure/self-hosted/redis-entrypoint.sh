#!/bin/sh
set -eu

umask 077

config_dir=/run/taskedin-redis
config_path=$config_dir/redis.conf
password=${REDIS_PASSWORD-}

if [ "${#password}" -ne 64 ]; then
  echo "redis entrypoint: invalid configuration" >&2
  exit 1
fi

case "$password" in
  *[!0-9a-f]*)
    echo "redis entrypoint: invalid configuration" >&2
    exit 1
    ;;
esac

mkdir -p "$config_dir"
{
  printf '%s\n' \
    'appendonly yes' \
    'appendfsync everysec' \
    'maxmemory 256mb' \
    'maxmemory-policy noeviction' \
    "requirepass $password"
} >"$config_path"

chmod 0600 "$config_path"
chown redis:redis "$config_dir" "$config_path"
unset password REDIS_PASSWORD

exec /usr/local/bin/docker-entrypoint.sh redis-server "$config_path"
