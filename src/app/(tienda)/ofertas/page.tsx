import Link from 'next/link'
import { Grilla } from '@/components/Tarjeta'
import { getCatalogo } from '@/lib/db'
import { tarjeta } from '@/lib/reglas'
export const metadata = { title: 'Ofertas y 2da', alternates: { canonical: '/ofertas' } }
export default async function Pagina() {
  const { productos } = await getCatalogo(), segunda = productos.filter(p => p.segunda), ofertas = productos.filter(p => !p.segunda && p.variantes.some(v => v.oferta !== null))
  return <div className="contenedor pagina"><nav className="migas" aria-label="Ruta"><Link href="/">Inicio</Link></nav><h1>Ofertas y 2da</h1><div className="chips"><a href="#ofertas">En oferta ({ofertas.length})</a><a href="#segunda">De segunda mano ({segunda.length})</a></div>
    <section className="bloque" id="ofertas"><div className="titulo"><h2>En oferta</h2></div>{ofertas.length ? <Grilla lista={ofertas.map(tarjeta)} /> : <p>Ahora no hay ofertas. Vuelve pronto.</p>}</section>
    <section className="bloque" id="segunda"><div className="titulo"><h2>De segunda mano</h2></div>{segunda.length ? <Grilla lista={segunda.map(tarjeta)} /> : <p>Ahora no hay productos de segunda mano.</p>}</section></div>
}
