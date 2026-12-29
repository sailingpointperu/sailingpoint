import Link from 'next/link'
import { equipo } from '@/lib/panel'
import { usd } from '@/lib/reglas'
export default async function Hoy() { const { db, yo } = await equipo(), { data: r } = await db.rpc('equipo_resumen')
  const c: [string, number, string, boolean?][] = [['Por cobrar', r.por_cobrar, '/panel/pedidos?estado=pendiente'], ['Por preparar', r.por_preparar, '/panel/pedidos?estado=pagado'], ['En ruta', r.en_ruta, '/panel/pedidos?estado=en_ruta'], ['Sin stock suficiente', r.alertas, '/panel/pedidos?estado=alerta', true], ['Comprobantes pendientes', r.comprobantes, '/panel/comprobantes', true], ['Poco stock', r.poco, '/panel/stock?ver=poco'], ['Reseñas por aprobar', r.resenas, '/panel/resenas?ver=pendientes'], ['Piden aviso de stock', r.avisos, '/panel/busquedas']]
  return <><div className="cab"><h1>Hola, {yo.nombre}</h1><Link className="b azul" href="/panel/pedidos/nuevo">Nuevo pedido</Link></div>
    <div className="cifras">{c.map(([t, n, h, al]) => <Link key={t} href={h} className={al && n ? 'alerta' : ''}><b>{n}</b><span>{t}</span></Link>)}</div>
    <div className="dos"><section className="caja"><h2>Ventas del mes</h2><p className="monto">{usd(Number(r.mes_total))}</p><p>{r.mes_pedidos} pedidos pagados</p></section><section className="caja"><h2>Más vendidos del mes</h2>{r.top.length ? <ol>{r.top.map((x: any) => <li key={x.nombre}>{x.nombre} <b>{x.unidades}</b></li>)}</ol> : <p>Todavía no hay ventas este mes.</p>}</section></div></> }
