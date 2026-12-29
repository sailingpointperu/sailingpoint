import Anthropic from '@anthropic-ai/sdk'
import { conClaude, guardarConsulta, sinClaude, type Mensaje } from '@/lib/asistente'
import { getCatalogo, getSaber, publico } from '@/lib/db'
export const maxDuration = 60
export async function POST(req: Request) {
  const c = await req.json().catch(() => null) as { mensajes?: Mensaje[]; pagina?: string; consulta?: string } | null
  const ms = Array.isArray(c?.mensajes) ? c.mensajes.slice(-12).filter(m => m && (m.rol === 'cliente' || m.rol === 'asistente') && typeof m.texto === 'string' && m.texto.trim()).map(m => ({ rol: m.rol, texto: m.texto.slice(0, 1200) })) : []
  while (ms.length && ms[0].rol !== 'cliente') ms.shift()
  const ultimo = ms.at(-1); if (!ultimo || ultimo.rol !== 'cliente') return Response.json({ error: 'Escribe tu consulta.' }, { status: 400 })
  const cat = await getCatalogo(), ip = req.headers.get('x-real-ip') ?? 'local', pagina = typeof c?.pagina === 'string' ? c.pagina.slice(0, 200) : ''
  const consulta = typeof c?.consulta === 'string' && /^[0-9a-f-]{36}$/i.test(c.consulta) ? c.consulta : undefined
  if (process.env.ANTHROPIC_API_KEY) {
    const { data: cupo } = await publico().rpc('cupo_asistente', { p_visitante: ip })
    if (cupo) try { return Response.json(await conClaude(cat, ms, pagina, undefined, ip, consulta, await getSaber().catch(e => { console.error('asistente', e); return undefined }))) } catch (e) { console.error('asistente', e instanceof Anthropic.APIError ? `${e.status} ${e.type}` : e) }
  }
  const r = { ...sinClaude(cat, ultimo.texto), consulta }
  if (r.whatsapp) await guardarConsulta(r, { visitante: ip, pagina, charla: ms }, { resumen: r.whatsapp, motivo: 'otro' })
  return Response.json(r)
}
