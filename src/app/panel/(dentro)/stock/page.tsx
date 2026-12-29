import Masivo from '@/components/panel/Masivo'
import { equipo, todas } from '@/lib/panel'
import { fechaLima } from '@/lib/reglas'
export const metadata = { title: 'Stock' }
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) { const { ver } = await searchParams, { db } = await equipo(), l = await todas(db), nom = new Map(l.map(x => [x.id, x.nombre]))
  const { data: m } = await db.from('movimientos_stock').select('id,variante_id,cantidad,saldo,motivo,usuario,creado').order('id', { ascending: false }).limit(60)
  return <><h1>Stock</h1><Masivo soloStock filas={ver === 'poco' ? l.filter(x => x.aviso > 0 && x.stock <= x.aviso) : l} /><section className="caja"><h2>Últimos movimientos</h2><div className="tabla"><table><thead><tr><th>Fecha</th><th>Producto</th><th className="n">Cambio</th><th className="n">Queda</th><th>Motivo</th><th>Quién</th></tr></thead><tbody>{m?.map(x => <tr key={x.id}><td>{fechaLima(x.creado, true)}</td><td>{nom.get(x.variante_id) ?? x.variante_id}</td><td className="n">{x.cantidad > 0 ? '+' : ''}{x.cantidad}</td><td className="n">{x.saldo}</td><td>{x.motivo}</td><td>{x.usuario}</td></tr>)}</tbody></table>{!m?.length && <p className="nada">Todavía no hay movimientos.</p>}</div></section></> }
