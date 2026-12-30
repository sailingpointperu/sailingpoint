/** Dirección pública de la web, para correos, mapa del sitio y Google. */
export const WEB = (process.env.WEB_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : 'http://localhost:3000')).replace(/\/$/, '')
export const ABIERTA = process.env.WEB_PUBLICA === 'si'
