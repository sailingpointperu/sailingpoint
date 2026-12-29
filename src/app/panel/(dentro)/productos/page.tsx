import Link from 'next/link'
import Accion from '@/components/panel/Accion'
import Filtro, { Paginas } from '@/components/panel/Filtro'
import { plano } from '@/lib/busqueda'
import { equipo, filas, todas } from '@/lib/panel'
import { foto, usd } from '@/lib/reglas'
export const metadata = { title: 'Productos' }
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { q = '', ver = '', p = '1' } = await searchParams, { db } = await equipo(), n = Math.max(1, Number(p) || 1)
  const [ps, vs, { data: cs }] = await Promise.all([filas<any>((a, b) => db.from('productos').select('id,slug,nombre,categoria,subcategoria,imagenes,visible,cotizar,destacado,descripcion').order('nombre').order('id').range(a, b)), todas(db), db.from('categorias').select('slug,nombre')])
  const cat = new Map((cs ?? []).map(c => [c.slug, c.nombre])), por = Map.groupBy(vs, v => v.producto_id), ws = plano(q).split(/\s+/).filter(Boolean)
  const l = ps.map(x => { const v = por.get(x.id) ?? [], pr = v.map(y => y.oferta ?? y.precio).filter(y => y !== null) as number[]; return { ...x, v, stock: v.reduce((s, y) => s + y.stock, 0), min: Math.min(...pr), max: Math.max(...pr), hayPrecio: pr.length > 0 } })
    .filter(x => (!ws.length || ws.every(w => plano(x.nombre + ' ' + x.v.map((y: any) => y.codigo).join(' ')).includes(w))) && (!ver || (ver === 'ocultos' ? !x.visible : ver === 'agotados' ? x.stock <= 0 && !x.cotizar : ver === 'destacados' ? x.destacado !== null : ver === 'descripcion' ? !x.descripcion.trim() : !x.imagenes.length)))
  return <><div className="cab"><h1>Productos</h1><div className="botones"><Link className="b" href="/panel/productos/masivo">Editor masivo</Link><Link className="b azul" href="/panel/productos/nuevo">Nuevo producto</Link></div></div>
    <Filtro base="/panel/productos" q={q} nombre="ver" actual={ver} texto="Nombre o código" pestañas={[['', `Todos`], ['agotados', 'Agotados'], ['ocultos', 'Ocultos'], ['destacados', 'Destacados'], ['descripcion', 'Sin descripción'], ['fotos', 'Sin foto']]} /><p>{l.length} productos</p>
    <div className="tabla"><table><thead><tr><th></th><th>Producto</th><th>Categoría</th><th className="n">Stock</th><th className="n">Precio</th><th>Visible</th></tr></thead><tbody>{l.slice((n - 1) * 50, n * 50).map(x => <tr key={x.id}><td><img src={foto(x.imagenes[0], true)} alt="" width="48" height="48" loading="lazy" /></td><td><Link href={`/panel/productos/${x.id}`}><b>{x.nombre}</b></Link><small>{x.v.length > 1 ? `${x.v.length} variantes` : x.v[0]?.codigo}</small></td><td>{cat.get(x.categoria)}<small>{cat.get(x.subcategoria)}</small></td><td className="n">{x.cotizar ? '—' : x.stock}</td><td className="n">{x.cotizar || !x.hayPrecio ? 'Cotizar' : x.min === x.max ? usd(x.min) : `${usd(x.min)} a ${usd(x.max)}`}</td><td><Accion orden={{ tabla: 'productos', id: x.id, valores: { visible: !x.visible } }}>{x.visible ? 'Sí' : 'No'}</Accion></td></tr>)}</tbody></table></div>
    <Paginas base="/panel/productos" p={n} hay={l.length > n * 50} sp={{ q, ver }} /></>
}
