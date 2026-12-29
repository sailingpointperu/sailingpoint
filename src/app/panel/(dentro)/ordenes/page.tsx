import Link from 'next/link'
import Filtro from '@/components/panel/Filtro'
import { equipo, ESTADO_ORDEN, filas, sello } from '@/lib/panel'
import { plano } from '@/lib/busqueda'
import { fechaLima, usd } from '@/lib/reglas'
export const metadata = { title: 'Órdenes a pedido' }
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { estado = '', q = '', proveedor = '' } = await searchParams, { db } = await equipo(), t = await filas<any>((a, b) => db.from('ordenes').select('*').order('creada', { ascending: false }).order('codigo', { ascending: false }).range(a, b)), ws = plano(q).split(/\s+/).filter(Boolean)
  const cerrada = (e: string) => e === 'Entregado' || e === 'CANCELADO', l = t.filter(o => (estado ? o.estado === estado : ws.length || !cerrada(o.estado)) && (!proveedor || o.proveedor === proveedor) && ws.every(w => plano(`${o.codigo} ${o.cliente} ${o.productos} ${o.cotizacion} ${o.proveedor}`).includes(w)))
  const provs = [...new Set(t.filter(o => !cerrada(o.estado)).map(o => o.proveedor).filter(Boolean))].sort()
  return <><div className="cab"><h1>Órdenes a pedido</h1><Link className="b azul" href="/panel/ordenes/nueva">Nueva orden</Link></div>
    <p className="aviso-azul">Mientras se prueba, la hoja «Tabla Ordenes a Pedido» sigue mandando y es la que envía los correos. Cambiar una orden aquí no avisa al cliente ni cambia la hoja.</p>
    <Filtro base="/panel/ordenes" q={q} actual={estado} texto="Código, cliente, producto o CT" pestañas={[['', 'Abiertas'], ...ESTADO_ORDEN.map(e => [e, e] as [string, string])]} />
    <div className="tabs" style={{ marginBottom: 12 }}>{['', ...provs].map(v => <Link key={v} href={`/panel/ordenes?${new URLSearchParams({ ...(estado && { estado }), ...(q && { q }), ...(v && { proveedor: v }) })}`} aria-current={proveedor === v ? 'page' : undefined}>{v || 'Todos los proveedores'}</Link>)}</div><p>{l.length} órdenes</p>
    <div className="tabla"><table><thead><tr><th>Orden</th><th>Cliente</th><th>Productos</th><th>Estado</th><th>Llegada</th><th className="n">Valor</th><th className="n">Pagado</th></tr></thead><tbody>{l.map(o => <tr key={o.codigo}><td><Link href={`/panel/ordenes/${o.codigo}`}><b>{o.codigo}</b></Link><small>{fechaLima(o.creada)} {o.cotizacion}</small></td><td>{o.cliente}</td><td className="multi">{o.productos.split("\n").slice(0, 4).join("\n")}{o.productos.split("\n").length > 4 && `\ny ${o.productos.split("\n").length - 4} más`}<small>{o.proveedor}</small></td><td><span className={'sello ' + sello(o.estado)}>{o.estado}</span></td><td>{o.eta ? fechaLima(o.eta + 'T12:00:00-05:00') : '—'}<small>{o.medio}</small></td><td className="n">{o.valor === null ? '—' : usd(Number(o.valor))}</td><td className="n">{Math.round(o.pagado * 100)}%</td></tr>)}</tbody></table>{!l.length && <p className="nada">No hay órdenes aquí.</p>}</div></>
}
