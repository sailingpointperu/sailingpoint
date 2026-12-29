import Link from 'next/link'
import Filtro, { Paginas } from '@/components/panel/Filtro'
import { camposCliente, equipo } from '@/lib/panel'
import { Formulario } from '@/components/panel/Accion'
import { fechaLima, usd } from '@/lib/reglas'
import { plano } from '@/lib/busqueda'
export const metadata = { title: 'Clientes' }
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { q = '', categoria = '', p = '1' } = await searchParams, { db } = await equipo(), n = Math.max(1, Number(p) || 1), s = q.replace(/[,()"\\%*]/g, ' ').trim()
  let c = db.from('crm_clientes').select('*', { count: 'exact' }).order('ultima_compra', { ascending: false, nullsFirst: false }).order('nombre').range((n - 1) * 50, n * 50 - 1)
  if (s) c = c.or(`clave.ilike.%${plano(s)}%,correo.ilike.%${s}%,telefono.ilike.%${s}%,documento.ilike.%${s}%,codigo.ilike.%${s}%`); if (categoria) c = c.ilike('categoria', categoria)
  const { data, error, count } = await c; if (error) throw new Error(error.message)
  return <><div className="cab"><h1>Clientes</h1><div className="botones"><Link className="b" href="/panel/clientes/web">Registrados en la web nueva</Link></div></div><Filtro base="/panel/clientes" q={q} nombre="categoria" actual={categoria} texto="Nombre, correo, teléfono, documento o código" pestañas={[['', 'Todos'], ['optimist', 'Optimist'], ['laser', 'ILCA / Laser'], ['sunfish', 'Sunfish'], ['ropa', 'Ropa'], ['oceanicos', 'Oceánicos']]} /><p>{count} clientes</p>
    <div className="tabla"><table><thead><tr><th>Cliente</th><th>Contacto</th><th>Categoría</th><th>Última compra</th><th className="n">Pedidos</th><th className="n">Total comprado</th></tr></thead><tbody>{data.map(x => <tr key={x.id}><td><Link href={`/panel/clientes/${encodeURIComponent(x.id)}`}><b>{x.nombre}</b></Link><small>{x.codigo}</small></td><td>{x.telefono}<small>{x.correo}</small></td><td>{x.categoria}</td><td>{x.ultima_compra ? fechaLima(x.ultima_compra + 'T12:00:00-05:00') : '—'}</td><td className="n">{x.n_pedidos ?? '—'}</td><td className="n">{x.total_comprado === null ? '—' : usd(Number(x.total_comprado))}</td></tr>)}</tbody></table>{!data.length && <p className="nada">No hay clientes aquí.</p>}</div><Paginas base="/panel/clientes" p={n} hay={(count ?? 0) > n * 50} sp={{ q, categoria }} />
    <details className="caja"><summary>Agregar un cliente</summary><Formulario fn="equipo_crm" fijos={{ p_id: null }} caja="p" ir="/panel/clientes/" campos={camposCliente()} boton="Agregar" /></details></>
}
