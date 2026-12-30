import { armarCorreo, mandar } from '@/lib/correos'
import { publico } from '@/lib/db'
export const maxDuration = 60
/** Lo llama la base cada minuto si hay correos por enviar. En modo de prueba van siempre a la dirección de prueba, nunca al cliente. */
export async function POST(req: Request) {
  const { clave } = await req.json().catch(() => ({})); if (typeof clave !== 'string' || !/^[0-9a-f]{64}$/.test(clave)) return new Response(null, { status: 404 })
  if (!process.env.RESEND_API_KEY || !process.env.CORREO_DESDE) return Response.json({ error: 'sin conectar' }, { status: 503 })
  const db = publico(), { data, error } = await db.rpc('tareas_correos', { p_clave: clave }); if (error) return new Response(null, { status: 404 })
  let bien = 0
  for (const c of data as any[]) { // de a uno: el servicio limita los envíos por segundo
    const para = c.prueba ? process.env.CORREO_PRUEBA : c.pedido.correo, m = armarCorreo(c.pedido, c.tipo)
    // La clave fija evita que un reintento mande el mismo correo dos veces.
    const e = para ? await mandar(para, (c.prueba ? '[PRUEBA] ' : '') + m.asunto, m.html, `correo-auto-${c.id}`) : 'Falta la dirección de prueba.'
    const g = await db.rpc('tarea_correo', { p_clave: clave, p_id: c.id, p_para: para ?? null, p_error: e }); if (!e && !g.error) bien++
  }
  return Response.json({ tomados: (data as any[]).length, bien })
}
