#!/bin/bash
# Reconstruye la base LOCAL de pruebas (Supabase en Docker). Nunca apunta a producción.
# Uso: scripts/local-db.sh [carpeta con lista.json de extraer.py]
set -e; cd "$(dirname "$0")/.."; export PGPASSWORD=postgres
P="psql -h 127.0.0.1 -p 54322 -U postgres -v ON_ERROR_STOP=1 -q -At"
$P -c "drop schema public cascade; create schema public; grant usage on schema public to anon, authenticated, service_role; grant all on schema public to postgres;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role; alter default privileges in schema public grant all on sequences to anon, authenticated, service_role; delete from auth.users;" 2>&1 | grep -v NOTICE || true
for f in supabase/migrations/*.sql; do $P -f "$f"; done
{ echo "select public.importar_catalogo(\$json\$"; cat datos/catalogo.json; echo "\$json\$::jsonb);"; } | $P
$P -c "select public.agrupar_categorias()"
$P -f supabase/fichas.sql
$P -f supabase/barcos.sql
$P -f supabase/por-cantidad.sql
if [ -n "$1" ]; then { echo "select public.aplicar_stock_tiendada(\$json\$"; cat "$1/lista.json"; echo "\$json\$::jsonb);"; } | $P; fi
$P -c "notify pgrst, 'reload schema'"
