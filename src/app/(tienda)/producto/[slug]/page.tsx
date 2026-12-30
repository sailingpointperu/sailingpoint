import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import Ficha from '@/components/Ficha'
import { Estrellas } from '@/components/iconos'
import { Grilla } from '@/components/Tarjeta'
import Video from '@/components/Video'
import { parecidos } from '@/lib/busqueda'
import { getCatalogo } from '@/lib/db'
import { marcasDe } from '@/lib/marcas'
import { foto, tarjeta } from '@/lib/reglas'
type P = { params: Promise<{ slug: string }> }
export const generateStaticParams = () => []
const hallar = async ({ params }: P) => { const { slug } = await params, cat = await getCatalogo(); return { cat, p: cat.productos.find(x => x.slug === slug || x.id === slug) } }
export async function generateMetadata(x: P) { const { p } = await hallar(x); return p ? { title: p.nombre, alternates: { canonical: `/producto/${p.slug}` }, description: p.descripcion.replace(/[#*_\n]+/g, ' ').slice(0, 155) || undefined, openGraph: { images: p.imagenes[0] ? [foto(p.imagenes[0])] : [] } } : {} }
export default async function Producto(x: P) {
  const { cat, p } = await hallar(x); if (!p) notFound(); if ((await x.params).slug !== p.slug) permanentRedirect(`/producto/${p.slug}`)
  const c = cat.categorias.find(k => k.slug === p.categoria), g = c?.padre ? cat.categorias.find(k => k.slug === c.padre) : null, s = cat.categorias.find(k => k.slug === p.subcategoria), res = cat.resenas.filter(r => r.productos.some(q => q.slug === p.slug)), t = tarjeta(p), propias = p.caracteristicas.some(c => c.nombre === 'Marca') || !p.marca ? p.caracteristicas : [{ nombre: 'Marca', valor: marcasDe([p])[0].nombre }, ...p.caracteristicas], navega = cat.barcos.filter(b => p.barcos.includes(b.slug)).map(b => b.nombre).join(', ')
  const car = [...propias, ...(navega ? [{ nombre: 'Sirve para', valor: navega }] : []), ...(p.homologado === null ? [] : [{ nombre: 'Homologación', valor: p.homologado ? 'Homologado' : 'No homologado' }])]
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.nombre, image: p.imagenes.map(i => foto(i)), description: p.descripcion.slice(0, 500), ...(p.marca ? { brand: { '@type': 'Brand', name: p.marca } } : {}), ...(t.desde !== null ? { offers: { '@type': 'Offer', price: t.desde, priceCurrency: 'USD', availability: 'https://schema.org/' + (t.hay ? 'InStock' : 'OutOfStock') } } : {}) }
  return <div className="contenedor pagina">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
    <nav className="migas" aria-label="Ruta"><Link href="/">Inicio</Link>{g && <Link href={`/categoria/${g.slug}`}>{g.nombre}</Link>}{c && <Link href={`/categoria/${c.slug}`}>{c.nombre}</Link>}{s && c && <Link href={`/categoria/${c.slug}/${s.slug}`}>{s.nombre}</Link>}</nav>
    <Ficha p={p} barcos={cat.barcos.filter(b => p.barcos.includes(b.slug))} ajustes={cat.ajustes} />
    {(car.length > 0 || p.tallas.length > 0 || p.video) && <div className="ficha-mas">
      {car.length > 0 && <section><h2>Características</h2><dl className="caracteristicas">{car.map((c, i) => <div key={i}><dt>{c.nombre}</dt><dd>{c.valor}</dd></div>)}</dl></section>}
      {p.tallas.length > 0 && <section><h2>Guía de tallas</h2><div className="guia">{p.tallas.map(i => <a key={i} href={foto(i)} target="_blank"><img src={foto(i)} alt={`Guía de tallas de ${p.nombre}`} loading="lazy" /></a>)}</div></section>}
      {p.video && <section><h2>Video</h2><Video id={p.video} nombre={p.nombre} /></section>}</div>}
    {res.length > 0 && <section className="bloque"><div className="titulo"><h2>Reseñas de este producto</h2></div><div className="resenas">{res.map(r => <blockquote key={r.id}><Estrellas n={r.estrellas} /><p>{r.texto}</p><footer>{r.nombre}</footer></blockquote>)}</div></section>}
    <section className="bloque"><div className="titulo"><h2>También te puede servir</h2></div><Grilla fila lista={parecidos(cat, p).map(tarjeta)} /></section>
  </div>
}
