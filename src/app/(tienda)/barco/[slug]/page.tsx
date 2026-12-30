import { notFound } from 'next/navigation'
import PaginaLista from '@/components/Pagina'
import { principales } from '@/lib/categorias'
import { getCatalogo } from '@/lib/db'
type P = { params: Promise<{ slug: string }> }
type Q = P & { searchParams: Promise<{ cat?: string; tipo?: string }> }
export async function generateMetadata({ params }: P) { const { slug } = await params; return { alternates: { canonical: `/barco/${slug}` }, title: 'Todo para ' + ((await getCatalogo()).barcos.find(b => b.slug === slug)?.nombre ?? 'tu barco') } }
export default async function Barco({ params, searchParams }: Q) {
  const { slug } = await params, { cat: c, tipo } = await searchParams, cat = await getCatalogo(), b = cat.barcos.find(x => x.slug === slug); if (!b) notFound()
  const todos = cat.productos.filter(p => p.barcos.includes(slug)), base = `/barco/${slug}`, cs = principales(cat.categorias).filter(x => todos.some(p => p.categoria === x.slug)), act = cs.find(x => x.slug === c), enCat = act ? todos.filter(p => p.categoria === act.slug) : todos, ts = act ? cat.categorias.filter(x => x.padre === act.slug && enCat.some(p => p.subcategoria === x.slug)) : [], t = ts.find(x => x.slug === tipo)
  return <PaginaLista key={`${c}${tipo}`} cat={cat} titulo={act ? `${(t ?? act).nombre} para ${b.nombre}` : `Todo para ${b.nombre}`} sinBarco lista={t ? enCat.filter(p => p.subcategoria === t.slug) : enCat} migas={[{ href: '/barco', nombre: 'Búsqueda por barco' }]}
    chips={[{ href: base, nombre: 'Todo', activo: !act }, ...cs.map(x => ({ href: `${base}?cat=${x.slug}`, nombre: x.nombre, activo: x.slug === act?.slug }))]}
    chips2={act && ts.length > 1 ? [{ href: `${base}?cat=${act.slug}`, nombre: 'Todo', activo: !t }, ...ts.map(x => ({ href: `${base}?cat=${act.slug}&tipo=${x.slug}`, nombre: x.nombre, activo: x.slug === t?.slug }))] : undefined} />
}
