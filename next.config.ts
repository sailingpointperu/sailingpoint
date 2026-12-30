import type { NextConfig } from 'next'
const config: NextConfig = {
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
  // Direcciones de la tienda anterior. Sirven cuando el dominio apunte aquí o si Tiendada redirige.
  redirects: async () => [
    { source: '/product/:id', destination: '/producto/:id', permanent: true }, { source: '/products', destination: '/productos', permanent: true }, { source: '/reviews', destination: '/resenas', permanent: true }, { source: '/barco/kite-wing', destination: '/barco/kitesurf', permanent: false },
    ...Object.entries({ 'PC-4DEB2BB4': '/categoria/ropa', 'PC-438EA894': '/categoria/maletines', 'PC-4629A8E4': '/categoria/cabos', 'PC-4DEB2AB4': '/categoria/accesorios', 'PC-43839554': '/categoria/poleas', 'PC-4AA58974': '/categoria/casco', 'PC-498B3B34': '/categoria/timon-orza', 'PC-4D39E334': '/categoria/palos', 'PC-4D338684': '/categoria/velas', 'PC-432A8284': '/categoria/botes', 'PC-45EEE324': '/segunda-mano', 'PC-46565B64': '/productos', 'PC-43A8E374': '/productos', 'PC-42A7D664': '/categoria/botes/lanchas' }).map(([a, b]) => ({ source: `/category/${a}`, destination: b, permanent: true })),
    ...Object.entries({ 'about-us': '/info/nosotros', faq: '/preguntas', refunds: '/info/cambios-y-devoluciones', shipping: '/info/envios-y-pagos', terms: '/info/terminos' }).map(([a, b]) => ({ source: `/information/${a}`, destination: b, permanent: true })),
  ],
  headers: async () => [
    { source: '/media/:f*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    { source: '/:p*', headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'X-Frame-Options', value: 'DENY' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }] },
  ],
}
export default config
