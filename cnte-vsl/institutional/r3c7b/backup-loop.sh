#!/bin/sh
# Isolated synthetic staging only, read-only backup login, no Docker socket.
set -eu
umask 077
export PGHOST=127.0.0.1 PGPORT=5432 PGDATABASE=vsl_r3c7b PGUSER=vsl7b_backup PGCONNECT_TIMEOUT=5
export PGPASSWORD="$(cat /run/secrets/backup)"
while :; do
  stamp="$(date -u +%Y%m%dT%H%M%SZ)"
  tmp="/backup/.${stamp}.partial"
  dump="/backup/${stamp}.dump"
  if pg_dump -Fc --no-owner --no-privileges -f "$tmp" && pg_restore -l "$tmp" >/dev/null; then
    mv "$tmp" "$dump"
    (cd /backup && sha256sum "${stamp}.dump" > "${stamp}.sha256")
    printf '%s backup verified\n' "$stamp"
    # bounded retention: only completed generated backups older than 14 days, in this exact mounted folder.
    find /backup -maxdepth 1 -type f \( -name '20??????T??????Z.dump' -o -name '20??????T??????Z.sha256' \) -mtime +14 -delete
  else
    printf '%s backup FAILED\n' "$stamp" >&2
    exit 1
  fi
  sleep 86400
done
