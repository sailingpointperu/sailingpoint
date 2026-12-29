import { buscar, palabras } from '@/lib/busqueda'
import { enlace } from '@/lib/categorias'
import { getCatalogo } from '@/lib/db'
import { tarjeta } from '@/lib/reglas'
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get('q') ?? '').slice(0, 80), cat = await getCatalogo(), r = buscar(cat, q, 200)
  const pq = palabras(r.correccion ?? q)
  const secciones = [...cat.barcos.map(b => ({ nombre: 'todo para ' + b.nombre, ruta: `/barco/${b.slug}`, w: palabras(b.nombre) })), ...cat.categorias.map(c => ({ nombre: c.nombre, ruta: enlace(cat.categorias, c), w: palabras(c.nombre) }))]
    .filter(s => pq.length && pq.every(w => s.w.some(x => x.startsWith(w)))).slice(0, 2).map(({ nombre, ruta }) => ({ nombre, ruta }))
  return Response.json({ productos: r.productos.slice(0, 7).map(tarjeta), total: r.productos.length, exacto: r.exacto, correccion: r.correccion, secciones }, { headers: { 'Cache-Control': 'private, max-age=30' } })
}
