import { notFound } from 'next/navigation'
import PaginaLista from '@/components/Pagina'
import { principales } from '@/lib/categorias'
import { getCatalogo } from '@/lib/db'
import { marcasDe, slugMarca } from '@/lib/marcas'
type P = { params: Promise<{ slug: string }> }
export async function generateMetadata({ params }: P) { const { slug } = await params; return { title: marcasDe((await getCatalogo()).productos).find(m => m.slug === slug)?.nombre ?? 'Marca', alternates: { canonical: `/marca/${slug}` } } }
export default async function PaginaMarca({ params, searchParams }: P & { searchParams: Promise<{ cat?: string }> }) {
  const { slug } = await params, { cat: c } = await searchParams, cat = await getCatalogo(), m = marcasDe(cat.productos).find(x => x.slug === slug); if (!m) notFound()
  const todos = cat.productos.filter(p => p.marca && slugMarca(p.marca) === slug), base = `/marca/${slug}`, cs = principales(cat.categorias).filter(x => todos.some(p => p.categoria === x.slug)), act = cs.find(x => x.slug === c)
  return <PaginaLista key={c} cat={cat} titulo={act ? `${act.nombre} ${m.nombre}` : m.nombre} lista={act ? todos.filter(p => p.categoria === act.slug) : todos} migas={[{ href: '/marca', nombre: 'Búsqueda por marca' }]} chips={[{ href: base, nombre: 'Todo', activo: !act }, ...cs.map(x => ({ href: `${base}?cat=${x.slug}`, nombre: x.nombre, activo: x.slug === act?.slug }))]} />
}
