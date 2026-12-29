import Anthropic from '@anthropic-ai/sdk'
import { conClaude, sinClaude, type Mensaje } from '@/lib/asistente'
import { getCatalogo, publico } from '@/lib/db'
export const maxDuration = 60
export async function POST(req: Request) {
  const c = await req.json().catch(() => null) as { mensajes?: Mensaje[]; pagina?: string } | null
  const ms = Array.isArray(c?.mensajes) ? c.mensajes.slice(-12).filter(m => m && (m.rol === 'cliente' || m.rol === 'asistente') && typeof m.texto === 'string' && m.texto.trim()).map(m => ({ rol: m.rol, texto: m.texto.slice(0, 1200) })) : []
  while (ms.length && ms[0].rol !== 'cliente') ms.shift()
  const ultimo = ms.at(-1); if (!ultimo || ultimo.rol !== 'cliente') return Response.json({ error: 'Escribe tu consulta.' }, { status: 400 })
  const cat = await getCatalogo(), ip = req.headers.get('x-real-ip') ?? 'local'
  if (process.env.ANTHROPIC_API_KEY) {
    const { data: cupo } = await publico().rpc('cupo_asistente', { p_visitante: ip })
    if (cupo) try { return Response.json(await conClaude(cat, ms, typeof c?.pagina === 'string' ? c.pagina.slice(0, 200) : '')) } catch (e) { console.error('asistente', e instanceof Anthropic.APIError ? `${e.status} ${e.type}` : e) }
  }
  return Response.json(sinClaude(cat, ultimo.texto))
}
