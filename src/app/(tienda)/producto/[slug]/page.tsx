import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import Ficha from '@/components/Ficha'
import { Estrellas } from '@/components/iconos'
import { Grilla } from '@/components/Tarjeta'
import { parecidos } from '@/lib/busqueda'
import { getCatalogo } from '@/lib/db'
import { foto, tarjeta } from '@/lib/reglas'
type P = { params: Promise<{ slug: string }> }
export const generateStaticParams = () => []
const hallar = async ({ params }: P) => { const { slug } = await params, cat = await getCatalogo(); return { cat, p: cat.productos.find(x => x.slug === slug || x.id === slug) } }
export async function generateMetadata(x: P) { const { p } = await hallar(x); return p ? { title: p.nombre, alternates: { canonical: `/producto/${p.slug}` }, description: p.descripcion.replace(/[#*_\n]+/g, ' ').slice(0, 155) || undefined, openGraph: { images: p.imagenes[0] ? [foto(p.imagenes[0])] : [] } } : {} }
export default async function Producto(x: P) {
  const { cat, p } = await hallar(x); if (!p) notFound(); if ((await x.params).slug !== p.slug) permanentRedirect(`/producto/${p.slug}`)
  const c = cat.categorias.find(k => k.slug === p.categoria), g = c?.padre ? cat.categorias.find(k => k.slug === c.padre) : null, s = cat.categorias.find(k => k.slug === p.subcategoria), res = cat.resenas.filter(r => r.productos.some(q => q.slug === p.slug)), t = tarjeta(p)
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.nombre, image: p.imagenes.map(i => foto(i)), description: p.descripcion.slice(0, 500), ...(p.marca ? { brand: { '@type': 'Brand', name: p.marca } } : {}), ...(t.desde !== null ? { offers: { '@type': 'Offer', price: t.desde, priceCurrency: 'USD', availability: 'https://schema.org/' + (t.hay ? 'InStock' : 'OutOfStock') } } : {}) }
  return <div className="contenedor pagina">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
    <nav className="migas" aria-label="Ruta"><Link href="/">Inicio</Link>{g && <Link href={`/categoria/${g.slug}`}>{g.nombre}</Link>}{c && <Link href={`/categoria/${c.slug}`}>{c.nombre}</Link>}{s && c && <Link href={`/categoria/${c.slug}/${s.slug}`}>{s.nombre}</Link>}</nav>
    <Ficha p={p} barcos={cat.barcos.filter(b => p.barcos.includes(b.slug))} ajustes={cat.ajustes} />
    {res.length > 0 && <section className="bloque"><div className="titulo"><h2>Reseñas de este producto</h2></div><div className="resenas">{res.map(r => <blockquote key={r.id}><Estrellas n={r.estrellas} /><p>{r.texto}</p><footer>{r.nombre}</footer></blockquote>)}</div></section>}
    <section className="bloque"><div className="titulo"><h2>También te puede servir</h2></div><Grilla fila lista={parecidos(cat, p).map(tarjeta)} /></section>
  </div>
}
