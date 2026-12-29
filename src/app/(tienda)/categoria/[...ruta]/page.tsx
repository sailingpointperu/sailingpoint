import { notFound } from 'next/navigation'
import PaginaLista from '@/components/Pagina'
import { getCatalogo } from '@/lib/db'
type P = { params: Promise<{ ruta: string[] }> }
export const generateStaticParams = () => []
async function datos({ params }: P) { const { ruta } = await params, cat = await getCatalogo(); const c = cat.categorias.find(x => x.slug === ruta[0] && !x.padre), s = ruta[1] ? cat.categorias.find(x => x.slug === ruta[1] && x.padre === c?.slug) : null; if (!c || (ruta[1] && !s) || ruta.length > 2) notFound(); return { cat, c, s } }
export async function generateMetadata(p: P) { const { c, s } = await datos(p); return { title: s ? `${s.nombre} · ${c.nombre}` : c.nombre } }
export default async function Categoria(p: P) {
  const { cat, c, s } = await datos(p), todos = cat.productos.filter(x => x.categoria === c.slug), lista = s ? todos.filter(x => x.subcategoria === s.slug) : todos
  const base = `/categoria/${c.slug}`
  return <PaginaLista cat={cat} titulo={s?.nombre ?? c.nombre} lista={lista} migas={s ? [{ href: base, nombre: c.nombre }] : []}
    chips={[{ href: base, nombre: 'Todo', activo: !s }, ...cat.categorias.filter(h => h.padre === c.slug && todos.some(x => x.subcategoria === h.slug)).map(h => ({ href: `${base}/${h.slug}`, nombre: h.nombre, activo: h.slug === s?.slug }))]} />
}
