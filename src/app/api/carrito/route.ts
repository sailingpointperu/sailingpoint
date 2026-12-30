import { getCatalogo } from '@/lib/db'
import { detalleVariante, precioDe } from '@/lib/reglas'
import type { Item } from '@/lib/tipos'
export async function POST(req: Request) {
  const pedidos = await req.json().catch(() => null); if (!Array.isArray(pedidos)) return Response.json({ items: [] }, { status: 400 })
  const { productos } = await getCatalogo(), items: Item[] = []
  for (const x of pedidos.slice(0, 60)) for (const p of productos) { const v = p.variantes.find(v => v.id === x?.id); if (v?.hay && !p.cotizar && v.precio !== null) items.push({ id: v.id, slug: p.slug, nombre: p.nombre, detalle: detalleVariante(p, v.opciones), imagen: v.imagen ?? p.imagenes[0] ?? null, precio: precioDe(v)!, cantidad: Math.max(1, Math.min(1000, Number(x.cantidad) || 1)), porMetro: p.porMetro, porCantidad: p.porCantidad }) }
  return Response.json({ items })
}
