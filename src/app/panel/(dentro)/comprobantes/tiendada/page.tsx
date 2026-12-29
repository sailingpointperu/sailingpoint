import Link from 'next/link'
import Filtro, { Paginas } from '@/components/panel/Filtro'
import { plano } from '@/lib/busqueda'
import { equipo } from '@/lib/panel'
import { fechaLima, usd } from '@/lib/reglas'
export const metadata = { title: 'Comprobantes de Tiendada' }
const EST: [string, string][] = [['', 'Todos'], ['Aceptado', 'Aceptados'], ['Rechazado', 'Rechazados'], ['Pendiente', 'Pendientes'], ['Error', 'Con error'], ['Anulado', 'Anulados']]
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { q = '', p = '1', estado = '' } = await searchParams, { db } = await equipo(), n = Math.max(1, Number(p) || 1), s = plano(q).replace(/[,()"\\%*_]/g, ' ').trim()
  let c = db.from('comprobantes_tiendada').select('*').order('fecha', { ascending: false, nullsFirst: false }).order('id').range((n - 1) * 50, n * 50); if (s) c = c.ilike('busca', `%${s}%`); if (EST.some(([e]) => e && e === estado)) c = c.eq('estado', estado)
  const { data, error } = await c; if (error) throw new Error(error.message)
  return <><p><Link href="/panel/comprobantes">← Comprobantes</Link></p><h1>Comprobantes de Tiendada</h1><p>Boletas, facturas y notas de crédito emitidas en Tiendada. Solo consulta. Los PDF se abren desde el emisor.</p>
    <div className="tabs">{EST.map(([e, t]) => <Link key={t} href={`/panel/comprobantes/tiendada?${new URLSearchParams({ ...(q && { q }), ...(e && { estado: e }) })}`} aria-current={e === estado ? 'page' : undefined}>{t}</Link>)}</div>
    <Filtro base="/panel/comprobantes/tiendada" q={q} texto="Número, cliente, documento o pedido" />
    <div className="tabla"><table><thead><tr><th>Fecha</th><th>Comprobante</th><th>Pedido</th><th>Cliente</th><th className="n">Monto</th><th>Estado</th><th>Archivos</th></tr></thead><tbody>{data.slice(0, 50).map(x => <tr key={x.id}><td>{x.fecha ? fechaLima(x.fecha + 'T12:00:00-05:00') : '—'}</td><td>{x.tipo}<small>{x.numero ?? 'Sin número'}</small></td><td>{x.pedido && <Link href={`/panel/pedidos/historial?q=${x.pedido}`}>{x.pedido}</Link>}</td><td>{x.cliente}<small>{/^0+$/.test(x.documento ?? '') ? '' : x.documento}</small></td><td className="n">{x.monto === null ? '—' : usd(Number(x.monto))}</td><td>{x.estado}</td><td>{x.pdf && <a href={x.pdf} target="_blank" rel="noreferrer">PDF</a>} {x.xml && <a href={x.xml} target="_blank" rel="noreferrer">XML</a>}{!x.pdf && !x.xml && 'Sin archivo'}</td></tr>)}</tbody></table>{!data.length && <p className="nada">No hay comprobantes aquí.</p>}</div><Paginas base="/panel/comprobantes/tiendada" p={n} hay={data.length > 50} sp={{ q, estado }} /></>
}
