#!/bin/bash
set -euo pipefail
umask 077
R11="${1:?isolated path}"; R8=/var/backups/cnte-vsl-staging/r3c8.imK1ia; PG=cnte-vsl-r3c7-pg
[[ "$R11" == /var/backups/cnte-vsl-staging/r3c11.* && -d "$R11" && ! -e "$R11/code" ]]
[[ "$(docker inspect -f '{{.HostConfig.NetworkMode}}' "$PG")" == none ]]
for c in dex pilot sync; do if docker inspect "cnte-vsl-r3c11-$c" >/dev/null 2>&1; then echo 'R11 already exists; stop'; exit 1; fi; done
[[ "$(free -m | awk '/^Mem:/{print $7}')" -ge 3000 ]]
cp -a "$R8/code" "$R11/code"
cp "$R8/dex-template.json" "$R11/dex-template.json"
mkdir -m700 "$R11/secrets" "$R11/sync-secret" "$R11/evidence" "$R11/idp"
python3 "$R11/build.py" "$R11/code"
cp "$R11/prepare.mjs" "$R11/code/prepare.mjs"
docker run --rm --network none --memory 384m --cpus 0.75 -v "$R11:/test" -w /test/code node:20-bookworm node prepare.mjs
openssl rand -hex 32 | tr -d '\n' > "$R11/secrets/app-password"
openssl rand -hex 32 | tr -d '\n' > "$R11/sync-secret/sync-password"
openssl rand 32 > "$R11/secrets/evidence-key"; cp "$R11/secrets/evidence-key" "$R11/sync-secret/evidence-key"
openssl req -x509 -newkey rsa:2048 -nodes -days 7 -subj /CN=127.0.0.1 -addext subjectAltName=IP:127.0.0.1 -keyout "$R11/secrets/tls-key.pem" -out "$R11/secrets/tls-cert.pem" 2>/dev/null
docker exec "$PG" createdb -U postgres vsl_r3c11
sed 's/synthetic-r3c8-pilot/synthetic-r3c11-pilot/g' "$R8/sync.sql" > "$R11/sync.sql"
cat "$R11/code/institutional/r3c7/schema.sql" "$R11/code/institutional/r3c7/fixture.sql" "$R11/code/roster.sql" "$R8/scheduling.sql" "$R11/sync.sql" | docker exec -i "$PG" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d vsl_r3c11
printf "CREATE ROLE vsl11_app LOGIN PASSWORD '%s' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION; CREATE ROLE vsl11_sync LOGIN PASSWORD '%s' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION; REVOKE CONNECT ON DATABASE vsl_r3c11 FROM PUBLIC; GRANT CONNECT ON DATABASE vsl_r3c11 TO vsl11_app,vsl11_sync; GRANT USAGE ON SCHEMA vsl7 TO vsl11_app,vsl11_sync; GRANT EXECUTE ON FUNCTION vsl7.request(text,text,jsonb) TO vsl11_app; GRANT EXECUTE ON FUNCTION vsl7.sync_approved(jsonb) TO vsl11_sync;" "$(cat "$R11/secrets/app-password")" "$(cat "$R11/sync-secret/sync-password")" | docker exec -i "$PG" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d vsl_r3c11
docker run -d --name cnte-vsl-r3c11-dex --network container:$PG --memory 256m --cpus 0.5 --restart=no --user 0 -v "$R11/dex-new.json:/etc/dex/config.json:ro" -v "$R11/idp:/var/dex" --entrypoint /usr/local/bin/dex dexidp/dex:v2.46.1-alpine serve /etc/dex/config.json >/dev/null
sleep 2
docker run -d --name cnte-vsl-r3c11-pilot --network container:$PG --memory 512m --cpus 1 --restart=no -v "$R11/code:/test:ro" -v "$R11/evidence:/evidence" -v "$R11/secrets:/secrets:ro" -w /test -e NODE_EXTRA_CA_CERTS=/secrets/tls-cert.pem node:20-bookworm node pilot.mjs >/dev/null
docker run -d --name cnte-vsl-r3c11-sync --network container:$PG --memory 256m --cpus 0.5 --restart=no -v "$R11/code:/test:ro" -v "$R11/evidence:/evidence:ro" -v "$R11/sync-secret:/secrets:ro" -w /test node:20-bookworm node sync-worker.mjs >/dev/null
sleep 3
docker ps -a --filter name=cnte-vsl-r3c11 --format '{{.Names}} {{.Status}} {{.Ports}}'
docker logs --tail 4 cnte-vsl-r3c11-pilot
docker logs --tail 4 cnte-vsl-r3c11-sync

