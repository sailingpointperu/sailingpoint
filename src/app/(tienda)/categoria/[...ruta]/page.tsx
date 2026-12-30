import { notFound } from 'next/navigation'
import PaginaLista from '@/components/Pagina'
import { esGrupo, principales } from '@/lib/categorias'
import { getCatalogo } from '@/lib/db'
type P = { params: Promise<{ ruta: string[] }> }
export const generateStaticParams = () => []
async function datos({ params }: P) {
  const { ruta } = await params, cat = await getCatalogo(), cs = cat.categorias, pr = principales(cs), c = pr.find(x => x.slug === ruta[0]), g = cs.find(x => x.slug === (c ? c.padre : ruta[0]) && esGrupo(cs, x)), s = ruta[1] ? cs.find(x => x.slug === ruta[1] && x.padre === c?.slug) : null
  if ((!c && !g) || (ruta[1] && !s) || ruta.length > 2) notFound(); return { cat, pr, g, c, s }
}
export async function generateMetadata(p: P) { const { g, c, s } = await datos(p); return { alternates: { canonical: `/categoria/${s && c ? c.slug + '/' + s.slug : (c ?? g)!.slug}` }, title: s && c ? `${s.nombre} · ${c.nombre}` : (c ?? g)!.nombre } }
export default async function Categoria(p: P) {
  const { cat, pr, g, c, s } = await datos(p), subs = pr.filter(x => x.padre === g?.slug && cat.productos.some(q => q.categoria === x.slug))
  if (!c) return <PaginaLista cat={cat} titulo={g!.nombre} lista={cat.productos.filter(x => subs.some(q => q.slug === x.categoria))} chips={[{ href: `/categoria/${g!.slug}`, nombre: 'Todo', activo: true }, ...subs.map(x => ({ href: `/categoria/${x.slug}`, nombre: x.nombre, activo: false }))]} />
  const todos = cat.productos.filter(x => x.categoria === c.slug), base = `/categoria/${c.slug}`
  return <PaginaLista cat={cat} titulo={s?.nombre ?? c.nombre} lista={s ? todos.filter(x => x.subcategoria === s.slug) : todos} migas={[...(g ? [{ href: `/categoria/${g.slug}`, nombre: g.nombre }] : []), ...(s ? [{ href: base, nombre: c.nombre }] : [])]}
    chips={[{ href: base, nombre: `Todo ${c.nombre}`, activo: !s }, ...cat.categorias.filter(h => h.padre === c.slug && todos.some(x => x.subcategoria === h.slug)).map(h => ({ href: `${base}/${h.slug}`, nombre: h.nombre, activo: h.slug === s?.slug }))]} />
}
