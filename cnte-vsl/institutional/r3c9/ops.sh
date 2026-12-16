#!/bin/bash
# Root operator only, restricted synthetic R3C8. No external notification or networking.
set -euo pipefail
umask 077
r8="${1:?pilot path required}"; mode="${2:-check}"
[[ "$r8" == /var/backups/cnte-vsl-staging/r3c8.* && -d "$r8/code" && ! -L "$r8" ]]
[[ "$mode" == check || "$mode" == rotate-now ]]
exec 9>"$r8/r3c9/ops.lock"; flock -n 9 || exit 0
if [[ -e "$r8/r3c9/PAUSE" ]]; then echo 'PILOT_PAUSED'; exit 0; fi
pg=cnte-vsl-r3c7-pg; app=cnte-vsl-r3c8-pilot; sync=cnte-vsl-r3c8-sync; dex=cnte-vsl-r3c8-dex; backup=cnte-vsl-r3c8-backup
alert(){ echo "PILOT_ALERT $*" >&2; logger -p daemon.err -t cnte-vsl-r3c9 -- "PILOT_ALERT $*"; }
trap 'alert "operation failed (line $LINENO)"' ERR
[[ "$(docker inspect -f '{{.HostConfig.NetworkMode}}' "$pg")" == none ]]
id=$(docker inspect -f '{{.Id}}' "$pg")
for c in "$pg" "$dex" "$app" "$sync" "$backup"; do
 bindings=$(docker inspect -f '{{json .HostConfig.PortBindings}}' "$c")
 [[ "$bindings" == null || "$bindings" == '{}' ]]
 if [[ "$c" != "$pg" ]]; then [[ "$(docker inspect -f '{{.HostConfig.NetworkMode}}' "$c")" == "container:$id" ]]; fi
done
start(){ if [[ "$(docker inspect -f '{{.State.Running}}' "$1")" != true ]]; then alert "$1 stopped; recovering"; docker start "$1" >/dev/null; echo "PILOT_RECOVERY $1"; fi; }
start "$pg"
for i in {1..10}; do if docker exec "$pg" pg_isready -U postgres -d vsl_r3c8 >/dev/null 2>&1; then break; fi; sleep 1; done
docker exec "$pg" pg_isready -U postgres -d vsl_r3c8 >/dev/null
start "$dex"
pid=$(docker inspect -f '{{.State.Pid}}' "$pg")
nsrun(){ nsenter -t "$pid" -n -- "$@"; }
for i in {1..10}; do if nsrun curl --noproxy '*' -fsS --max-time 2 http://127.0.0.1:15556/dex/.well-known/openid-configuration >/dev/null; then break; fi; sleep 1; done
nsrun curl --noproxy '*' -fsS --max-time 2 http://127.0.0.1:15556/dex/.well-known/openid-configuration >/dev/null
start "$app"; start "$sync"; start "$backup"
cert="$r8/secrets/tls-cert.pem"; key="$r8/secrets/tls-key.pem"
healthy(){ [[ "$(nsrun curl --noproxy '*' -sS --max-time 4 --cacert "$cert" -o /dev/null -w '%{http_code}' https://127.0.0.1:18083/institutional)" == 401 ]]; }
waithealthy(){ for i in {1..12}; do if healthy 2>/dev/null; then return 0; fi; sleep 1; done; return 1; }
if [[ "$mode" == rotate-now ]] || ! openssl x509 -checkend 172800 -noout -in "$cert" >/dev/null; then
 tmp=$(mktemp -d "$r8/r3c9/tls.XXXXXX")
 cp -p "$key" "$tmp/old-key"; cp -p "$cert" "$tmp/old-cert"
 openssl req -x509 -newkey rsa:2048 -nodes -days 7 -subj /CN=127.0.0.1 -addext subjectAltName=IP:127.0.0.1 -keyout "$tmp/new-key" -out "$tmp/new-cert" 2>/dev/null
 openssl verify -CAfile "$tmp/new-cert" -verify_ip 127.0.0.1 "$tmp/new-cert" >/dev/null
 docker stop --time 20 "$app" >/dev/null
 mv "$tmp/new-key" "$key"; mv "$tmp/new-cert" "$cert"
 if docker start "$app" >/dev/null && waithealthy; then
  echo 'PILOT_TLS_ROTATED'; rm -f "$tmp/old-key" "$tmp/old-cert"; rmdir "$tmp"
 else
  alert 'certificate rotation failed; restoring prior key and certificate'
  docker stop --time 20 "$app" >/dev/null || true
  mv "$tmp/old-key" "$key"; mv "$tmp/old-cert" "$cert"; docker start "$app" >/dev/null; waithealthy; exit 1
 fi
fi
waithealthy
# Compare a verified source with SQL checkpoint; permit brief in-flight synchronization only.
for i in {1..3}; do
 src=$(docker exec "$sync" node --input-type=module -e "import fs from 'node:fs';import {readProjection} from './project.mjs';const p=readProjection('/evidence/vsl-synthetic-evidence.json',fs.readFileSync('/secrets/evidence-key'));console.log(p.generation)")
 db=$(docker exec "$pg" psql -X -At -U postgres -d vsl_r3c8 -c 'SELECT generation FROM vsl7.sync_checkpoint')
 [[ "$src" =~ ^[0-9]+$ && "$db" =~ ^[0-9]+$ ]]
 if (( db == src )); then break; fi
 sleep 4
done
if (( db != src )); then alert "evidence synchronization mismatch: source=$src db=$db"; exit 1; fi
# Verify the most recent scheduled backup and checksum, not just container state.
dump=$(find "$r8/scheduled" -maxdepth 1 -name '20??????T??????Z.dump' -type f -mmin -1560 -printf '%f\n' | sort | tail -1)
if [[ -z "$dump" ]]; then alert 'daily database backup missing or stale'; exit 1; fi
checksum="$r8/scheduled/${dump%.dump}.sha256"
if [[ ! -f "$checksum" || -L "$checksum" ]] || ! read -r expected named < "$checksum" || [[ ! "$expected" =~ ^[a-f0-9]{64}$ || "$named" != "$dump" ]] || [[ "$(sha256sum "$r8/scheduled/$dump" | cut -d' ' -f1)" != "$expected" ]]; then alert 'daily database backup checksum invalid'; exit 1; fi
echo "PILOT_HEALTHY tls=verified auth=401 source_generation=$src db_generation=$db backup=checksum-verified"
