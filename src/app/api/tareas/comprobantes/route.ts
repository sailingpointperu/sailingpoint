import { emitir } from '@/lib/comprobante'
import { publico } from '@/lib/db'
export const maxDuration = 60
/** Lo llama la base cada 5 minutos con su propia clave. Sin emisión automática encendida, la base no entrega nada. */
export async function POST(req: Request) {
  const { clave } = await req.json().catch(() => ({})); if (typeof clave !== 'string' || !/^[0-9a-f]{64}$/.test(clave)) return new Response(null, { status: 404 })
  if (!process.env.NUBEFACT_RUTA || !process.env.NUBEFACT_TOKEN) return Response.json({ error: 'sin conectar' }, { status: 503 })
  const demo = process.env.NUBEFACT_DEMO === 'si', factura = process.env.NUBEFACT_SERIE_FACTURA || (demo ? 'FFF1' : undefined), boleta = process.env.NUBEFACT_SERIE_BOLETA || (demo ? 'BBB1' : undefined), db = publico()
  const { data, error } = await db.rpc('tareas_comprobantes', { p_clave: clave, p_series: { factura, boleta }, p_demo: demo }); if (error) return new Response(null, { status: 404 })
  const n = await Promise.all((data as any[]).map(async c => { const r = await emitir(c, c.intentos > 0); const g = await db.rpc('tarea_comprobante', { p_clave: clave, p_id: c.id, p_enlace: r.enlace ?? null, p_error: r.error ?? null, p_sunat: r.sunat ?? null }); return !r.error && !g.error }))
  return Response.json({ tomados: n.length, bien: n.filter(Boolean).length })
}
