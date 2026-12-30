import type { MetadataRoute } from 'next'
import { ABIERTA, WEB } from '@/lib/web'
export default function robots(): MetadataRoute.Robots {
  return ABIERTA ? { rules: { userAgent: '*', allow: '/', disallow: ['/panel', '/api/', '/cuenta', '/carrito', '/pagar', '/pedido/', '/libro-de-reclamaciones/', '/buscar'] }, sitemap: WEB + '/sitemap.xml' } : { rules: { userAgent: '*', disallow: '/' } }
}
