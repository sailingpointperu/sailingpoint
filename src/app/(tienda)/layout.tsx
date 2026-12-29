import Link from 'next/link'
import Asistente from '@/components/Asistente'
import Cabecera from '@/components/Cabecera'
import { Wsp } from '@/components/iconos'
import { getCatalogo } from '@/lib/db'
import { whatsapp } from '@/lib/reglas'
export const revalidate = 60
export default async function Tienda({ children }: { children: React.ReactNode }) {
  const cat = await getCatalogo(), a = cat.ajustes
  const usados = new Set(cat.productos.flatMap(p => [p.categoria, p.subcategoria]))
  const menu = cat.categorias.filter(c => !c.padre && usados.has(c.slug)).map(c => ({ slug: c.slug, nombre: c.nombre, hijos: cat.categorias.filter(h => h.padre === c.slug && usados.has(h.slug)).map(h => ({ slug: h.slug, nombre: h.nombre })) }))
  const prom = cat.resenas.length ? cat.resenas.reduce((s, r) => s + r.estrellas, 0) / cat.resenas.length : 5
  return <>
    <a className="saltar" href="#contenido">Ir al contenido</a>
    {a.modo_prueba && <p className="aviso-prueba">Web de prueba: no cobra ni envía pedidos.</p>}
    <Cabecera menu={menu} barcos={cat.barcos} promedio={prom.toFixed(1).replace('.0', '')} />
    <main id="contenido">{children}</main>
    <footer className="pie"><div className="contenedor">
      <div><img src="/logo.webp" alt="Sailing Point" width="86" height="86" /><p>Vela ligera en Perú, hecha por navegantes.</p></div>
      <div><h2>Información</h2><Link href="/info/nosotros">Acerca de nosotros</Link><Link href="/preguntas">Preguntas frecuentes</Link><Link href="/info/envios-y-pagos">Envíos y pagos</Link><Link href="/info/cambios-y-devoluciones">Devoluciones</Link><Link href="/blog">Blog</Link></div>
      <div><h2>Legal</h2><Link href="/info/terminos">Términos y condiciones</Link><Link href="/info/privacidad">Políticas y privacidad</Link><a href={(a as any).reclamos} target="_blank" rel="noreferrer">Libro de reclamaciones</a></div>
      <div><h2>Contacto</h2><a href={whatsapp(a.whatsapp, 'Hola, Sailing Point. Tengo una consulta.')} target="_blank" rel="noreferrer">WhatsApp +51 962 007 830</a><a href={a.instagram} target="_blank" rel="noreferrer">Instagram @sailingpoint_</a><Link href="/cuenta">Mis pedidos</Link><Link href="/segunda-mano">Segunda mano</Link></div>
    </div><p className="legal contenedor">SAILING POINT S.A.C. · RUC 20610482989 · Santiago de Surco, Lima</p></footer>
    <Asistente whatsapp={a.whatsapp} />
    <a className="flotante wsp" href={whatsapp(a.whatsapp, 'Hola. Me gustaría comprar un producto de su tienda.')} target="_blank" rel="noreferrer" aria-label="Escribir por WhatsApp"><Wsp /></a>
  </>
}
