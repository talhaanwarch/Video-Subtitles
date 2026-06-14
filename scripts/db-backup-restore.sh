#!/usr/bin/env bash
#
# db-backup-restore.sh
#
# Backup the live (Supabase, Postgres 17) database and restore it into a LOCAL
# Postgres 17 running in Docker. Scope: the `public` schema only (your app's
# Prisma-managed tables + data).
#
# Everything Postgres runs inside a `postgres:17` Docker image, so this never
# touches your system's Postgres client (v16) or server, and never interferes
# with your separate Azure 16 backup workflow.
#
# Usage:
#   ./scripts/db-backup-restore.sh backup            # dump live -> backups/<timestamp>.dump
#   ./scripts/db-backup-restore.sh restore [file]    # restore a dump into local Docker Postgres
#   ./scripts/db-backup-restore.sh sync              # backup, then restore the fresh dump
#   ./scripts/db-backup-restore.sh up                # just start the local Postgres 17 container
#   ./scripts/db-backup-restore.sh psql              # open psql into the local container
#
# The live connection is read from backend/.env (auto-normalized to Supabase's
# session pooler on port 5432, which pg_dump supports).
#
# Local target (override via env vars):
#   LOCAL_PORT     host port for the Docker Postgres (default 5433; avoids your
#                  system Postgres on 5432)
#   LOCAL_DB       database name (default video_subtitles)
#   LOCAL_PASSWORD postgres superuser password (default postgres)

set -euo pipefail

# ---- paths -------------------------------------------------------------------
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
ENV_FILE="${REPO_ROOT}/backend/.env"
BACKUP_DIR="${REPO_ROOT}/backups"

# ---- config ------------------------------------------------------------------
PG_IMAGE="postgres:17"
NETWORK="vsub-pgnet"
TARGET_CONTAINER="vsub-localpg"
DATA_VOLUME="vsub-pgdata"
DUMP_SCHEMA="public"

LOCAL_PORT="${LOCAL_PORT:-5433}"
LOCAL_DB="${LOCAL_DB:-video_subtitles}"
LOCAL_USER="postgres"
LOCAL_PASSWORD="${LOCAL_PASSWORD:-postgres}"

# Logs go to stderr so command stdout stays clean (e.g. `sync` captures the dump path).
err()  { echo "ERROR: $*" >&2; exit 1; }
info() { echo ">>> $*" >&2; }
mask() { echo "$1" | sed -E 's#(://[^:]+:)[^@]+(@)#\1****\2#'; }

require_docker() {
  command -v docker >/dev/null 2>&1 || err "docker not found. Install Docker first."
  docker info >/dev/null 2>&1 || err "Docker daemon not reachable. Is Docker running?"
}

# ---- read a pg_dump-usable live DATABASE_URL from backend/.env ---------------
# pg_dump cannot use Supabase's TRANSACTION pooler (port 6543, pgbouncer=true).
# A direct connection or the SESSION pooler (port 5432, no pgbouncer) works.
# We take the first uncommented DATABASE_URL and normalize 6543 -> 5432 and drop
# the pgbouncer flag, which yields the session-pooler endpoint.
get_source_url() {
  [ -f "${ENV_FILE}" ] || err "Cannot find ${ENV_FILE}"

  local url
  url="$(grep -aE '^DATABASE_URL=' "${ENV_FILE}" \
          | grep -vE ':6543|pgbouncer' \
          | tail -1 \
          | sed -E 's/^DATABASE_URL=//; s/^"//; s/"$//')"

  if [ -z "${url}" ]; then
    url="$(grep -aE '^DATABASE_URL=' "${ENV_FILE}" \
            | tail -1 \
            | sed -E 's/^DATABASE_URL=//; s/^"//; s/"$//')"
  fi
  [ -n "${url}" ] || err "No uncommented DATABASE_URL found in ${ENV_FILE}"

  url="${url//:6543/:5432}"
  url="$(echo "${url}" | sed -E 's/[?&]pgbouncer=true//; s/[?&]pgbouncer=1//')"
  echo "${url}"
}

# ---- local Postgres 17 container ---------------------------------------------
ensure_network() {
  docker network inspect "${NETWORK}" >/dev/null 2>&1 \
    || docker network create "${NETWORK}" >/dev/null
}

ensure_target() {
  require_docker
  ensure_network
  if ! docker ps --format '{{.Names}}' | grep -qx "${TARGET_CONTAINER}"; then
    if docker ps -a --format '{{.Names}}' | grep -qx "${TARGET_CONTAINER}"; then
      info "Starting existing container '${TARGET_CONTAINER}'"
      docker start "${TARGET_CONTAINER}" >/dev/null
    else
      info "Creating local Postgres 17 container '${TARGET_CONTAINER}' on host port ${LOCAL_PORT}"
      docker run -d \
        --name "${TARGET_CONTAINER}" \
        --network "${NETWORK}" \
        -p "${LOCAL_PORT}:5432" \
        -e POSTGRES_USER="${LOCAL_USER}" \
        -e POSTGRES_PASSWORD="${LOCAL_PASSWORD}" \
        -e POSTGRES_DB="${LOCAL_DB}" \
        -v "${DATA_VOLUME}:/var/lib/postgresql/data" \
        "${PG_IMAGE}" >/dev/null
    fi
  fi

  info "Waiting for local Postgres to accept connections..."
  local tries=0
  until docker exec "${TARGET_CONTAINER}" pg_isready -U "${LOCAL_USER}" -q 2>/dev/null; do
    tries=$((tries + 1))
    [ "${tries}" -gt 60 ] && err "Local Postgres did not become ready in time."
    sleep 1
  done
  info "Local Postgres ready at postgresql://${LOCAL_USER}:${LOCAL_PASSWORD}@localhost:${LOCAL_PORT}/${LOCAL_DB}"
}

# ---- backup ------------------------------------------------------------------
do_backup() {
  require_docker
  local src out base
  src="$(get_source_url)"
  mkdir -p "${BACKUP_DIR}"
  base="$(date +%Y%m%d_%H%M%S).dump"
  out="${BACKUP_DIR}/${base}"

  info "Source: $(mask "${src}")"
  info "Dumping schema '${DUMP_SCHEMA}' -> ${out}"

  # Pass values via env and let the CONTAINER shell expand them, so the password
  # never appears in the container's argv.
  docker run --rm \
    -e SRC_URL="${src}" \
    -e DUMP_SCHEMA="${DUMP_SCHEMA}" \
    -e OUT_FILE="/backups/${base}" \
    -v "${BACKUP_DIR}:/backups" \
    "${PG_IMAGE}" \
    sh -c 'pg_dump --dbname="$SRC_URL" --schema="$DUMP_SCHEMA" --no-owner --no-privileges --format=custom --file="$OUT_FILE"'

  info "Backup complete: ${out}"
  echo "${out}"
}

# ---- restore -----------------------------------------------------------------
do_restore() {
  local dump="${1:-}"
  ensure_target

  if [ -z "${dump}" ]; then
    dump="$(ls -1t "${BACKUP_DIR}"/*.dump 2>/dev/null | head -1 || true)"
    [ -n "${dump}" ] || err "No dump file given and none found in ${BACKUP_DIR}"
  fi
  [ -f "${dump}" ] || err "Dump file not found: ${dump}"
  local base
  base="$(basename "${dump}")"

  echo
  echo "WARNING: this DROPS and recreates the '${DUMP_SCHEMA}' schema in the"
  echo "local container DB '${LOCAL_DB}' (Docker volume ${DATA_VOLUME})."
  read -r -p "Continue? [y/N] " reply
  [[ "${reply}" =~ ^[Yy]$ ]] || { info "Aborted."; exit 0; }

  info "Resetting schema '${DUMP_SCHEMA}'"
  docker run --rm \
    --network "${NETWORK}" \
    -e PGPASSWORD="${LOCAL_PASSWORD}" \
    "${PG_IMAGE}" \
    psql -h "${TARGET_CONTAINER}" -U "${LOCAL_USER}" -d "${LOCAL_DB}" \
         -v ON_ERROR_STOP=1 \
         -c "DROP SCHEMA IF EXISTS ${DUMP_SCHEMA} CASCADE; CREATE SCHEMA ${DUMP_SCHEMA};"

  info "Restoring ${base} -> ${LOCAL_DB}"
  docker run --rm \
    --network "${NETWORK}" \
    -e PGPASSWORD="${LOCAL_PASSWORD}" \
    -v "${BACKUP_DIR}:/backups" \
    "${PG_IMAGE}" \
    pg_restore -h "${TARGET_CONTAINER}" -U "${LOCAL_USER}" -d "${LOCAL_DB}" \
               --no-owner --no-privileges \
               --schema="${DUMP_SCHEMA}" \
               "/backups/${base}" \
    || info "pg_restore finished with some non-fatal warnings (see above)."

  info "Restore complete."
  info "Local connection string:"
  echo "    postgresql://${LOCAL_USER}:${LOCAL_PASSWORD}@localhost:${LOCAL_PORT}/${LOCAL_DB}"
}

# ---- entrypoint --------------------------------------------------------------
cmd="${1:-}"
case "${cmd}" in
  backup)
    do_backup
    ;;
  restore)
    shift || true
    do_restore "${1:-}"
    ;;
  sync)
    file="$(do_backup | tail -1)"
    do_restore "${file}"
    ;;
  up)
    ensure_target
    ;;
  psql)
    ensure_target
    docker exec -it "${TARGET_CONTAINER}" psql -U "${LOCAL_USER}" -d "${LOCAL_DB}"
    ;;
  *)
    echo "Usage: $0 {backup|restore [file]|sync|up|psql}" >&2
    exit 1
    ;;
esac
