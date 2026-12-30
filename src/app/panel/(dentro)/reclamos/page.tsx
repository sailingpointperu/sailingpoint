import Link from 'next/link'
import Enviar from '@/components/panel/Enviar'
import { Formulario } from '@/components/panel/Accion'
import HojaReclamo from '@/components/HojaReclamo'
import { equipo } from '@/lib/panel'
import { diaHoja, diasPara, numeroHoja, type Reclamo } from '@/lib/reclamos'
import { fechaLima } from '@/lib/reglas'
export const metadata = { title: 'Reclamos' }
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { ver, lista } = await searchParams, ya = lista === 'respondidos', { db } = await equipo(), q = db.from('reclamos').select('*')
  const { data } = await (ya ? q.not('respondido', 'is', null).order('creado', { ascending: false }) : q.is('respondido', null).order('vence')).limit(200), l = (data ?? []) as Reclamo[], x = l.find(r => r.id === ver)
  const plazo = (r: Reclamo) => { const d = diasPara(r.vence); return <span className={d <= 3 ? 'error' : ''}>{diaHoja(r.vence)}<small>{d < 0 ? 'Vencido' : d === 0 ? 'Vence hoy' : `Faltan ${d} días`}</small></span> }
  const asunto = (r: Reclamo) => `mailto:${r.correo}?subject=${encodeURIComponent(`Respuesta a tu ${r.tipo} N.º ${numeroHoja(r)}`)}&body=${encodeURIComponent(r.respuesta ?? '')}`
  return <><h1>Libro de Reclamaciones</h1><p>Hay 15 días hábiles para responder por escrito y no se pueden ampliar. La fecha límite no descuenta feriados, así que puede salir antes que la legal. Las hojas se conservan al menos dos años.</p>
    <div className="tabs" style={{ marginBottom: 12 }}><Link href="/panel/reclamos" aria-current={!ya ? 'page' : undefined}>Por responder</Link><Link href="/panel/reclamos?lista=respondidos" aria-current={ya ? 'page' : undefined}>Respondidos</Link></div>
    <div className="tabla"><table><thead><tr><th>Hoja</th><th>Consumidor</th><th>Sobre</th><th>{ya ? 'Respondido' : 'Fecha límite'}</th></tr></thead><tbody>{l.map(r => <tr key={r.id}><td><Link scroll={false} href={`/panel/reclamos?${ya ? 'lista=respondidos&' : ''}ver=${r.id}`}>{numeroHoja(r)}</Link><small>{r.tipo === 'reclamo' ? 'Reclamo' : 'Queja'} · {fechaLima(r.creado)}</small></td><td>{r.nombre}<small>{r.telefono}</small></td><td>{r.descripcion}<small>{r.pedido}</small></td><td>{ya ? <>{diaHoja(r.respondido!)}<small>{r.respondido_por}</small></> : plazo(r)}</td></tr>)}</tbody></table>{!l.length && <p className="nada">{ya ? 'Todavía no hay hojas respondidas.' : 'No hay reclamos por responder.'}</p>}</div>
    {x && <>{!x.respondido && <section className="caja"><h2>Responder la hoja {numeroHoja(x)}</h2><p>1. Guarda la respuesta sin fecha. 2. Envíala {x.responder_por === 'carta' ? `por carta a ${x.domicilio}` : <a href={asunto(x)}>por correo a {x.correo}</a>}. 3. Pon la fecha en que la enviaste: la hoja se cierra y ya no cambia.</p>
      <Formulario key={x.id} fn="equipo_responder_reclamo" id={x.id} fijos={{ p_id: x.id }} campos={[{ k: 'p_acciones', t: 'Acciones adoptadas (las ve el consumidor al cerrar)', tipo: 'area', v: x.acciones, req: true }, { k: 'p_respuesta', t: 'Respuesta al consumidor', tipo: 'area', v: x.respuesta, req: true }, { k: 'p_fecha', t: 'Fecha en que se envió la respuesta', tipo: 'date', ayuda: 'Déjala vacía para guardar un borrador.' }]} /></section>}
      {x.quiere_copia && <section className="caja"><h2>Copia por correo</h2>{x.copia === 'enviada' ? <p className="bien">La copia ya se envió.</p> : <><p>El consumidor pidió una copia y todavía no sale. {x.copia}</p><Enviar que="reclamo" id={x.id} /></>}</section>}
      <section className="caja"><HojaReclamo r={x} /></section></>}</>
}
