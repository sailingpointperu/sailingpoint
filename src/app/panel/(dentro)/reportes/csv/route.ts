import { equipo, filas } from '@/lib/panel'
/** Un texto que empieza con = + - @ podría ejecutarse como fórmula en Excel. */
const celda = (v: unknown) => { let s = v == null ? '' : String(v); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, d = q.get('desde') ?? '', h = q.get('hasta') ?? '', F = /^\d{4}-\d{2}-\d{2}$/; if (!F.test(d) || !F.test(h)) return new Response('Fechas no válidas', { status: 400 })
  const { db } = await equipo(), l = await filas<Record<string, unknown>>((a, b) => db.rpc('reporte_pedidos', { p_desde: d, p_hasta: h }).range(a, b))
  const cols = ['ID Pedido', 'Fecha del pedido', 'Estado', 'Subtotal', 'Descuento cupón', 'Descuento promo', 'Costo de envío', 'Total', 'Monto recibido', 'ID Producto', 'Producto', 'Variante', 'SKU', 'Cantidad', 'Precio unitario', 'Método de pago', 'Método de entrega', 'Nombre', 'Apellido', 'Documento', 'Teléfono', 'Dirección', 'Correo', 'Departamento', 'Provincia', 'Distrito']
  return new Response('\ufeff' + [cols, ...l.map(x => cols.map(c => x[c]))].map(f => f.map(celda).join(',')).join('\r\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="pedidos_${d}_${h}.csv"`, 'cache-control': 'no-store' } })
}
