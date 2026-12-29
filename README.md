# Web de Sailing Point

Tienda y panel del equipo. Next.js + Supabase. Diseño: `docs/superpowers/specs/2026-12-29-web-nueva-design.md`.

## Probar en una computadora
1. `npm install`
2. `scripts/local-db.sh` levanta una base local con el catálogo público (necesita Docker).
3. Copiar `.env.example` a `.env.local` y completar.
4. `npm run dev`

- Reglas: `npx vitest run` (con las variables de `.env.test.local`).
- Recorrido completo, solo en la base local: `node --env-file=.env.test.local tests/e2e/flujo.mjs <carpeta>`.

## Reglas de este repositorio
No se guardan aquí claves, stock, códigos internos, costos ni datos de clientes.
La web pide un código de acceso (`ACCESO_CLAVE`) hasta que se ponga `WEB_PUBLICA=si`.
Pagos y comprobantes son simulados hasta conectar la pasarela y el facturador.
