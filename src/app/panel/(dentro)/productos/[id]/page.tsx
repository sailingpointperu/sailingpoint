import { notFound } from 'next/navigation'
import Editor from '@/components/panel/Editor'
import { equipo, todas } from '@/lib/panel'
import { fechaLima } from '@/lib/reglas'
export const metadata = { title: 'Producto' }
export default async function P({ params }: { params: Promise<{ id: string }> }) { const { id } = await params, { db } = await equipo()
  const [{ data: cs }, { data: bs }] = await Promise.all([db.from('categorias').select('slug,nombre,padre').order('orden'), db.from('barcos').select('slug,nombre').order('orden')])
  if (id === 'nuevo') return <Editor p={null} vs={[]} kit={[]} categorias={cs ?? []} barcos={bs ?? []} />
  const [{ data: p }, { data: vs }, { data: k }, { data: h }] = await Promise.all([db.from('productos').select('*').eq('id', id).maybeSingle(), db.from('variantes').select('*,inventario(codigo,stock,aviso_minimo)').eq('producto_id', id).eq('visible', true).order('orden'), db.from('kits').select('variante_id,cantidad').eq('producto_id', id), db.from('bitacora').select('id,tabla,antes,despues,usuario,creado').or(`registro.eq.${id.replace(/[^\w-]/g, '')},antes->>producto_id.eq.${id.replace(/[^\w-]/g, '')}`).order('id', { ascending: false }).limit(30)]); if (!p) notFound()
  const nom = new Map(k?.length ? (await todas(db)).map(x => [x.id, x.nombre]) : [])
  const cambios = (h ?? []).flatMap(x => Object.keys(x.despues ?? {}).filter(c => !['actualizado', 'orden'].includes(c) && JSON.stringify(x.antes?.[c]) !== JSON.stringify(x.despues[c])).map(c => ({ id: x.id + c, t: `${c}: ${corto(x.antes?.[c])} → ${corto(x.despues[c])}`, u: x.usuario, f: x.creado })))
  return <><Editor key={p.actualizado} p={p} vs={(vs ?? []) as any} kit={(k ?? []).map(x => ({ ...x, nombre: nom.get(x.variante_id) ?? x.variante_id }))} categorias={cs ?? []} barcos={bs ?? []} />{cambios.length > 0 && <section className="caja"><h2>Historial de cambios</h2><ul className="historial">{cambios.map(c => <li key={c.id}><span>{fechaLima(c.f, true)}</span> {c.t}<small>{c.u}</small></li>)}</ul></section>}</> }
const corto = (v: unknown) => v === null || v === undefined || v === '' ? 'vacío' : typeof v === 'object' ? 'lista' : String(v).slice(0, 60)
