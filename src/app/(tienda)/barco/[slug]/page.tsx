import { notFound } from 'next/navigation'
import PaginaLista from '@/components/Pagina'
import { getCatalogo } from '@/lib/db'
type P = { params: Promise<{ slug: string }> }
type Q = P & { searchParams: Promise<{ cat?: string }> }
export async function generateMetadata({ params }: P) { const { slug } = await params; return { title: 'Todo para ' + ((await getCatalogo()).barcos.find(b => b.slug === slug)?.nombre ?? 'tu barco') } }
export default async function Barco({ params, searchParams }: Q) {
  const { slug } = await params, { cat: c } = await searchParams, cat = await getCatalogo(), b = cat.barcos.find(x => x.slug === slug); if (!b) notFound()
  const todos = cat.productos.filter(p => p.barcos.includes(slug)), base = `/barco/${slug}`, cs = cat.categorias.filter(x => !x.padre && todos.some(p => p.categoria === x.slug)), act = cs.find(x => x.slug === c)
  return <PaginaLista key={c ?? ''} cat={cat} titulo={act ? `${act.nombre} para ${b.nombre}` : `Todo para ${b.nombre}`} sinBarco lista={act ? todos.filter(p => p.categoria === act.slug) : todos} migas={[{ href: '/barco', nombre: 'Por barco' }]}
    chips={[{ href: base, nombre: 'Todo', activo: !act }, ...cs.map(x => ({ href: `${base}?cat=${x.slug}`, nombre: x.nombre, activo: x.slug === act?.slug }))]} />
}
