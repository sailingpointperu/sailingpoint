// Crea la cuenta de una persona del equipo a partir de su invitación.
import { createClient } from 'npm:@supabase/supabase-js@2'

const responder = (estado: number, cuerpo: unknown) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { 'Content-Type': 'application/json' } })
Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return responder(405, { error: 'Método no permitido' })
  const { correo, codigo, clave } = await req.json().catch(() => ({}))
  if (typeof correo !== 'string' || typeof codigo !== 'string' || typeof clave !== 'string') return responder(400, { error: 'Faltan datos.' })
  if (clave.length < 10 || clave.length > 72) return responder(400, { error: 'La contraseña debe tener al menos 10 caracteres.' })
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const { data: inv, error } = await db.rpc('usar_invitacion', { p_correo: correo, p_codigo: codigo })
  if (error) return responder(500, { error: 'No se pudo revisar la invitación.' })
  if (!inv) return responder(403, { error: 'La invitación no es válida o ya venció.' })
  const { data: previo } = await db.rpc('usuario_por_correo', { p_correo: inv.correo })
  const r = previo ? await db.auth.admin.updateUserById(previo, { password: clave, email_confirm: true }) : await db.auth.admin.createUser({ email: inv.correo, password: clave, email_confirm: true })
  if (r.error) return responder(400, { error: 'No se pudo crear la cuenta. Prueba otra contraseña.' })
  const fin = await db.rpc('cerrar_invitacion', { p_correo: inv.correo, p_user: r.data.user.id })
  return fin.error ? responder(500, { error: 'No se pudo activar la cuenta.' }) : responder(200, { ok: true })
})
