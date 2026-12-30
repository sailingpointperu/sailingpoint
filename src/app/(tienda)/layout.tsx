import Link from 'next/link'
import Asistente from '@/components/Asistente'
import Cabecera from '@/components/Cabecera'
import Medicion from '@/components/Medicion'
import { Wsp } from '@/components/iconos'
import { arbol } from '@/lib/categorias'
import { getCatalogo } from '@/lib/db'
import { marcasDe } from '@/lib/marcas'
import { whatsapp } from '@/lib/reglas'
import { ABIERTA } from '@/lib/web'
export const revalidate = 60
export default async function Tienda({ children }: { children: React.ReactNode }) {
  const cat = await getCatalogo(), a = cat.ajustes
  const menu = arbol(cat.categorias, cat.productos)
  const prom = cat.resenas.length ? cat.resenas.reduce((s, r) => s + r.estrellas, 0) / cat.resenas.length : 5
  return <>
    {ABIERTA && <Medicion id={process.env.GA4_ID || 'G-YEYBKJG1FN'} />}
    <a className="saltar" href="#contenido">Ir al contenido</a>
    {a.modo_prueba && <p className="aviso-prueba">Web de prueba: no cobra ni envía pedidos.</p>}
    <Cabecera menu={menu} barcos={cat.barcos.map(({ slug, nombre }) => ({ slug, nombre }))} marcas={marcasDe(cat.productos).map(({ slug, nombre }) => ({ slug, nombre }))} promedio={prom.toFixed(1).replace('.0', '')} />
    <main id="contenido">{children}</main>
    <section className="medios-pago" aria-label="Medios de pago"><div className="contenedor"><h2>Paga como prefieras</h2><ul><li><img src="/pagos/tarjetas.webp" alt="Visa, Mastercard, Diners Club y American Express" height="30" loading="lazy" /><span>Tarjeta</span></li><li><img src="/pagos/yape.webp" alt="" height="44" loading="lazy" /><span>Yape</span></li><li><img src="/pagos/bcp.webp" alt="BCP" height="26" loading="lazy" /><span>Transferencia</span></li></ul><p>Pago seguro: los datos de tu tarjeta van directo a la pasarela, nunca los guardamos.</p></div></section>
    <footer className="pie"><div className="contenedor">
      <div><img src="/logo.webp" alt="Sailing Point" width="86" height="86" /><p>Vela ligera en Perú, hecha por navegantes.</p></div>
      <div><h2>Información</h2><Link href="/info/nosotros">Acerca de nosotros</Link><Link href="/preguntas">Preguntas frecuentes</Link><Link href="/info/envios-y-pagos">Envíos y pagos</Link><Link href="/info/cambios-y-devoluciones">Devoluciones</Link><Link href="/blog">Blog</Link></div>
      <div><h2>Legal</h2><Link href="/info/terminos">Términos y condiciones</Link><Link href="/info/privacidad">Política de privacidad</Link><Link className="libro" href="/libro-de-reclamaciones">Libro de Reclamaciones</Link></div>
      <div><h2>Contacto</h2><a href={whatsapp(a.whatsapp, 'Hola, Sailing Point. Tengo una consulta.')} target="_blank" rel="noreferrer">WhatsApp +51 962 007 830</a><a href={a.instagram} target="_blank" rel="noreferrer">Instagram @sailingpoint_</a><Link href="/cuenta">Mis pedidos</Link><Link href="/ofertas">Ofertas y 2da</Link><Link href="/marca">Marcas</Link><Link href="/barco#creditos">Créditos de fotos</Link></div>
    </div><p className="legal contenedor">SAILING POINT S.A.C. · RUC 20610482989 · Santiago de Surco, Lima</p></footer>
    <Asistente whatsapp={a.whatsapp} />
    <a className="flotante wsp" href={whatsapp(a.whatsapp, 'Hola. Me gustaría comprar un producto de su tienda.')} target="_blank" rel="noreferrer" aria-label="Escribir por WhatsApp"><Wsp /></a>
  </>
}
