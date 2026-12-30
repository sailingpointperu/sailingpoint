import Link from 'next/link'
import Filtro, { Paginas } from '@/components/panel/Filtro'
import { equipo } from '@/lib/panel'
import { ESTADOS, fechaLima, MEDIOS, usd } from '@/lib/reglas'
export const metadata = { title: 'Pedidos' }
const CANAL: Record<string, string> = { web: 'Web', whatsapp: 'WhatsApp', tienda: 'Tienda', mercado_libre: 'Mercado Libre', otro: 'Otro' }
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { estado = '', q = '', p = '1' } = await searchParams, { db } = await equipo(), n = Math.max(1, Number(p) || 1)
  let c = db.from('pedidos').select('id,numero,creado,nombre,celular,estado,alerta_pago,canal,entrega,medio_pago,total,envio,alerta_stock,stock_descontado,comprobantes(tipo,serie,numero,estado),pedido_items(cantidad)').order('numero', { ascending: false }).range((n - 1) * 50, n * 50)
  if (estado === 'alerta') c = c.eq('alerta_stock', true); else if (estado === 'pago') c = c.eq('alerta_pago', true); else if (estado === 'envio') c = c.eq('estado', 'pendiente').is('envio', null).eq('entrega->>tipo', 'envio'); else if (estado in ESTADOS) c = c.eq('estado', estado)
  const s = q.replace(/[,()"\\%*]/g, ' ').trim(), num = s.match(/^(?:spw-?)?(\d{3,9})$/i)
  if (num) c = c.or(`numero.eq.${num[1]},celular.ilike.%${num[1]}%`); else if (s) c = c.or(`nombre.ilike.%${s}%,correo.ilike.%${s}%,orden_sp.ilike.%${s}%`)
  const { data, error } = await c; if (error) throw new Error(error.message); const l = data.slice(0, 50) as any[]
  return <><div className="cab"><h1>Pedidos</h1><div className="botones"><Link className="b" href="/panel/pedidos/historial">Historial de Tiendada</Link><Link className="b azul" href="/panel/pedidos/nuevo">Nuevo pedido</Link></div></div>
    <Filtro base="/panel/pedidos" q={q} actual={estado} texto="N.º, nombre, correo o celular" pestañas={[['', 'Todos'], ...Object.entries(ESTADOS), ['envio', 'Falta envío'], ['pago', 'Pago por revisar'], ['alerta', 'Sin stock']] as [string, string][]} />
    <div className="tabla"><table><thead><tr><th>Pedido</th><th>Fecha</th><th>Cliente</th><th>Estado</th><th>Entrega</th><th>Pago</th><th>Comprobante</th><th className="n">Total</th></tr></thead><tbody>{l.map(o => <tr key={o.id}><td><Link href={`/panel/pedidos/${o.id}`}><b>SPW-{o.numero}</b></Link><small>{CANAL[o.canal]} · {o.pedido_items.reduce((a: number, i: any) => a + i.cantidad, 0)} u.</small></td><td>{fechaLima(o.creado, true)}</td><td>{o.nombre}<small>{o.celular}</small></td>
      <td><span className={'estado ' + o.estado}>{ESTADOS[o.estado as keyof typeof ESTADOS]}</span>{o.alerta_stock && <small className="error">Falta stock</small>}</td><td>{o.entrega.tipo === 'recojo' ? 'Recojo' : o.entrega.distrito}{o.alerta_pago && <small className="error">Pago por revisar</small>}{o.envio === null && <small className="error">Envío por definir</small>}</td><td>{MEDIOS[o.medio_pago]}</td><td>{o.comprobantes[0] ? `${o.comprobantes[0].serie ?? ''} ${o.comprobantes[0].estado}` : '—'}</td><td className="n">{usd(o.total)}</td></tr>)}</tbody></table>{!l.length && <p className="nada">No hay pedidos aquí.</p>}</div>
    <Paginas base="/panel/pedidos" p={n} hay={data.length > 50} sp={{ estado, q }} /></>
}
