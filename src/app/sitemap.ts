import type { MetadataRoute } from 'next'
import { arbol, type Nodo } from '@/lib/categorias'
import { getCatalogo } from '@/lib/db'
import { marcasDe } from '@/lib/marcas'
import { foto } from '@/lib/reglas'
import { WEB } from '@/lib/web'
import datos from '../../datos/catalogo.json'
import paginas from '../../datos/paginas.json'
export const revalidate = 3600
/** Solo lo publicado: el catálogo ya viene sin productos ocultos. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const cat = await getCatalogo(), enlaces = (n: Nodo): string[] => [n.href, ...n.hijos.flatMap(enlaces)], de = (r: string) => ({ url: WEB + r })
  const usados = new Set(cat.productos.flatMap(p => p.barcos))
  return [de('/'), ...['/productos', '/ofertas', '/barco', '/marca', '/resenas', '/preguntas', '/blog'].map(de), ...[...new Set(arbol(cat.categorias, cat.productos).flatMap(enlaces))].map(de), ...cat.barcos.filter(b => usados.has(b.slug)).map(b => de(`/barco/${b.slug}`)),
    ...marcasDe(cat.productos).map(m => de(`/marca/${m.slug}`)), ...cat.productos.map(p => ({ ...de(`/producto/${p.slug}`), images: p.imagenes.slice(0, 3).map(i => { const f = foto(i); return f.startsWith('http') ? f : WEB + f }) })), de('/libro-de-reclamaciones'), ...paginas.map(p => de(`/info/${p.slug}`)), ...datos.blog.map(b => de(`/blog/${b.slug}`))]
}
