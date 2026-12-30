import Link from 'next/link'
import Enviar from '@/components/panel/Enviar'
import { armarCorreo, TIPOS } from '@/lib/correos'
import { equipo } from '@/lib/panel'
import { fechaLima } from '@/lib/reglas'
export const metadata = { title: 'Correos' }
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { ver } = await searchParams, { db } = await equipo(), { data } = await db.from('correos').select('*,pedidos(*,pedido_items(*))').order('id', { ascending: false }).limit(100), l = (data ?? []) as any[], x = l.find(c => String(c.id) === ver) ?? l[0], m = x && armarCorreo(x.pedidos, x.tipo), listo = !!(process.env.RESEND_API_KEY && process.env.CORREO_DESDE && process.env.CORREO_PRUEBA)
  return <><h1>Correos al cliente</h1><p className="aviso-azul">{listo ? 'En modo de prueba, todos los correos van a la dirección de prueba del equipo. El envío automático se enciende con el visto bueno de Sailing Point.' : 'Cada cambio de un pedido prepara su correo y aquí se ve tal como llegará. No sale ninguno: falta conectar el servicio de envío.'}</p>
    <div className="dos"><div className="tabla"><table><thead><tr><th>Pedido</th><th>Correo</th><th>Estado</th></tr></thead><tbody>{l.map(c => <tr key={c.id}><td><Link href={`/panel/pedidos/${c.pedido_id}`}>SPW-{c.pedidos.numero}</Link><small>{c.pedidos.nombre}</small></td><td><Link scroll={false} href={`/panel/correos?ver=${c.id}`}>{TIPOS[c.tipo]}</Link><small>{fechaLima(c.creado, true)}</small></td><td>{c.estado === 'enviado' ? 'Enviado' : c.estado === 'error' ? 'Error' : c.estado === 'omitido' ? 'No hizo falta' : 'Preparado'}{c.error && <small className="error">{c.error}</small>}</td></tr>)}</tbody></table>{!l.length && <p className="nada">Haz un pedido de prueba y aquí saldrá su primer correo.</p>}</div>
      {m && <section className="caja"><h2>{m.asunto}</h2>{listo && <Enviar que="correo" id={x.id} />}<iframe className="vista" sandbox="" srcDoc={m.html} title="Vista del correo" /></section>}</div></>
}
