#!/usr/bin/env bash
#
# Regenera docs/school_db.sql (esquema canónico) desde la base de datos
# configurada en backend/.env (DATABASE_URL).
#
# Uso:
#   ./scripts/dump-schema.sh
#
# El dump resultante:
#   - Solo contiene ESTRUCTURA (sin datos).
#   - Se aplica sin dependencias de la versión de Postgres: se eliminan los
#     `SET` exclusivos de PG17+ (transaction_timeout) para que sirva tanto en
#     PostgreSQL 15 (docker local) como en PostgreSQL 18 (producción).
#
set -euo pipefail

DIR_RAIZ="$( cd "$( dirname "${BASH_SOURCE[0]}" )/.." && pwd )"
DESTINO="$DIR_RAIZ/docs/school_db.sql"
TEMPORAL="$(mktemp)"

cleanup() { rm -f "$TEMPORAL"; }
trap cleanup EXIT

if ! command -v node >/dev/null 2>&1; then
  export NVM_DIR="$HOME/.nvm"
  [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
fi

# Extrae las credenciales de DATABASE_URL a un archivo de entorno temporal
# (modo 600) para no exponerlas en la línea de comandos.
ENV_FILE="$(mktemp)"
chmod 600 "$ENV_FILE"
trap 'cleanup; rm -f "$ENV_FILE"' EXIT

# dotenv está instalado en backend/, por eso el snippet corre desde allí.
(
  cd "$DIR_RAIZ/backend"
  node -e "
require('dotenv').config()
const fs = require('fs')
const url = new URL(process.env.DATABASE_URL)
fs.writeFileSync('$ENV_FILE', [
  'PGPASSWORD=' + decodeURIComponent(url.password),
  'PGHOST=' + url.hostname,
  'PGPORT=' + (url.port || 5432),
  'PGUSER=' + decodeURIComponent(url.username),
  'PGDATABASE=' + url.pathname.replace(/^\//, ''),
  'PGSSLMODE=require'
].join('\n') + '\n')
"
)

echo "→ Volcando esquema desde la base de datos configurada..."
docker run --rm --env-file "$ENV_FILE" postgres:18-alpine \
  pg_dump --schema-only --no-owner --no-privileges --no-comments > "$TEMPORAL"

# Elimina configurações de sessão exclusivas de PostgreSQL 17+ para que el
# dump también aplique en PostgreSQL 15 (docker local / CI).
grep -vE "^SET transaction_timeout" "$TEMPORAL" > "$TEMPORAL.portable"

{
  echo "-- ============================================================"
  echo "-- ESQUEMA CANÓNICO - Sistema de Gestión Escolar (school.*)"
  echo "-- ============================================================"
  echo "-- Generado desde la base de datos de producción con:"
  echo "--   scripts/dump-schema.sh"
  echo "--"
  echo "-- Este archivo es la FUENTE DE VERDAD del esquema:"
  echo "--   - docker-compose.yml lo monta en /docker-entrypoint-initdb.d"
  echo "--   - CI (.github/workflows/ci.yml) lo aplica sobre Postgres limpio"
  echo "--"
  echo "-- Las migraciones Knex (backend/migrations) son incrementales y"
  echo "-- NO cubren el esquema completo: use este dump para bootstrap."
  echo "-- ============================================================"
  echo ""
  cat "$TEMPORAL.portable"
} > "$DESTINO"

TABLAS=$(grep -cE "^CREATE TABLE" "$DESTINO" || true)
VISTAS=$(grep -cE "^CREATE (MATERIALIZED )?VIEW" "$DESTINO" || true)
echo "✓ Esquema regenerado: $DESTINO ($TABLAS tablas, $VISTAS vistas)"
