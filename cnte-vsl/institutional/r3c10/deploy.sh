#!/bin/bash
set -euo pipefail
umask 077
R10="${1:?isolated path}"; R8=/var/backups/cnte-vsl-staging/r3c8.imK1ia; PG=cnte-vsl-r3c7-pg
[[ "$R10" == /var/backups/cnte-vsl-staging/r3c10.* && -d "$R10" && ! -e "$R10/code" ]]
[[ "$(docker inspect -f '{{.HostConfig.NetworkMode}}' "$PG")" == none ]]
for c in dex pilot sync; do if docker inspect "cnte-vsl-r3c10-$c" >/dev/null 2>&1; then echo 'R10 already exists; stop'; exit 1; fi; done
[[ "$(free -m | awk '/^Mem:/{print $7}')" -ge 1800 ]]
cp -a "$R8/code" "$R10/code"
cp "$R8/dex-template.json" "$R10/dex-template.json"
mkdir -m700 "$R10/secrets" "$R10/sync-secret" "$R10/evidence" "$R10/idp"
python3 "$R10/build.py" "$R10/code"
cp "$R10/prepare.mjs" "$R10/code/prepare.mjs"
docker run --rm --network none --memory 384m --cpus 0.75 -v "$R10:/test" -w /test/code node:20-bookworm node prepare.mjs
openssl rand -hex 32 | tr -d '\n' > "$R10/secrets/app-password"
openssl rand -hex 32 | tr -d '\n' > "$R10/sync-secret/sync-password"
openssl rand 32 > "$R10/secrets/evidence-key"; cp "$R10/secrets/evidence-key" "$R10/sync-secret/evidence-key"
openssl req -x509 -newkey rsa:2048 -nodes -days 7 -subj /CN=127.0.0.1 -addext subjectAltName=IP:127.0.0.1 -keyout "$R10/secrets/tls-key.pem" -out "$R10/secrets/tls-cert.pem" 2>/dev/null
docker exec "$PG" createdb -U postgres vsl_r3c10
sed 's/synthetic-r3c8-pilot/synthetic-r3c10-pilot/g' "$R8/sync.sql" > "$R10/sync.sql"
cat "$R10/code/institutional/r3c7/schema.sql" "$R10/code/institutional/r3c7/fixture.sql" "$R10/code/roster.sql" "$R8/scheduling.sql" "$R10/sync.sql" | docker exec -i "$PG" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d vsl_r3c10
printf "CREATE ROLE vsl10_app LOGIN PASSWORD '%s' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION; CREATE ROLE vsl10_sync LOGIN PASSWORD '%s' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION; REVOKE CONNECT ON DATABASE vsl_r3c10 FROM PUBLIC; GRANT CONNECT ON DATABASE vsl_r3c10 TO vsl10_app,vsl10_sync; GRANT USAGE ON SCHEMA vsl7 TO vsl10_app,vsl10_sync; GRANT EXECUTE ON FUNCTION vsl7.request(text,text,jsonb) TO vsl10_app; GRANT EXECUTE ON FUNCTION vsl7.sync_approved(jsonb) TO vsl10_sync;" "$(cat "$R10/secrets/app-password")" "$(cat "$R10/sync-secret/sync-password")" | docker exec -i "$PG" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d vsl_r3c10
docker run -d --name cnte-vsl-r3c10-dex --network container:$PG --memory 256m --cpus 0.5 --restart=no --user 0 -v "$R10/dex-new.json:/etc/dex/config.json:ro" -v "$R10/idp:/var/dex" --entrypoint /usr/local/bin/dex dexidp/dex:v2.46.1-alpine serve /etc/dex/config.json >/dev/null
sleep 2
docker run -d --name cnte-vsl-r3c10-pilot --network container:$PG --memory 512m --cpus 1 --restart=no -v "$R10/code:/test:ro" -v "$R10/evidence:/evidence" -v "$R10/secrets:/secrets:ro" -w /test -e NODE_EXTRA_CA_CERTS=/secrets/tls-cert.pem node:20-bookworm node pilot.mjs >/dev/null
docker run -d --name cnte-vsl-r3c10-sync --network container:$PG --memory 256m --cpus 0.5 --restart=no -v "$R10/code:/test:ro" -v "$R10/evidence:/evidence:ro" -v "$R10/sync-secret:/secrets:ro" -w /test node:20-bookworm node sync-worker.mjs >/dev/null
sleep 3
docker ps -a --filter name=cnte-vsl-r3c10 --format '{{.Names}} {{.Status}} {{.Ports}}'
docker logs --tail 4 cnte-vsl-r3c10-pilot
docker logs --tail 4 cnte-vsl-r3c10-sync
