// Invitaciones y permisos del panel contra la base LOCAL.
import { createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
const url = 'http://127.0.0.1:54321', pub = process.env.LOCAL_PUBLICA ?? '', sec = process.env.LOCAL_SECRETA ?? ''
const op = { auth: { persistSession: false } }, nuevo = () => createClient(url, pub || 'x', op), adm = createClient(url, sec || 'x', op)
const invitar = (correo: string, codigo: string, vence = 1) => adm.from('invitaciones').upsert({ correo, nombre: 'Prueba', rol: 'equipo', codigo_hash: createHash('sha256').update(codigo).digest('hex'), vence: new Date(Date.now() + vence * 864e5).toISOString(), intentos: 0, usada: null })
const usar = async (c: string, k: string) => (await adm.rpc('usar_invitacion', { p_correo: c, p_codigo: k })).data
describe.skipIf(!pub)('equipo', () => {
  it('la invitación exige código correcto, vigente y sin usar', async () => {
    expect((await invitar('a@inv.test', 'bueno')).error).toBeNull(); await invitar('b@inv.test', 'bueno', -1)
    expect(await usar('a@inv.test', 'malo')).toBeNull(); expect(await usar('b@inv.test', 'bueno')).toBeNull(); expect(await usar('c@inv.test', 'bueno')).toBeNull()
    expect(await usar('A@inv.test', 'bueno')).toMatchObject({ correo: 'a@inv.test', rol: 'equipo' })
    const u = (await adm.auth.admin.createUser({ email: 'a@inv.test', password: 'clave-larga-1', email_confirm: true })).data.user!
    expect((await adm.rpc('cerrar_invitacion', { p_correo: 'a@inv.test', p_user: u.id })).error).toBeNull()
    expect(await usar('a@inv.test', 'bueno')).toBeNull(); expect((await adm.rpc('cerrar_invitacion', { p_correo: 'a@inv.test', p_user: u.id })).error).toBeTruthy()
  })
  it('se bloquea tras 10 intentos', async () => { await invitar('d@inv.test', 'bueno'); for (let i = 0; i < 10; i++) await usar('d@inv.test', 'x' + i); expect(await usar('d@inv.test', 'bueno')).toBeNull() })
  it('solo el equipo usa el panel y solo un administrador invita', async () => {
    const eq = nuevo(), cli = nuevo(); await adm.auth.admin.createUser({ email: 'nadie@inv.test', password: 'clave-larga-1', email_confirm: true })
    expect((await eq.auth.signInWithPassword({ email: 'a@inv.test', password: 'clave-larga-1' })).error).toBeNull(); expect((await cli.auth.signInWithPassword({ email: 'nadie@inv.test', password: 'clave-larga-1' })).error).toBeNull()
    for (const [f, a] of [['equipo_resumen', {}], ['equipo_masivo', { p_cambios: [], p_motivo: 'x' }], ['equipo_guardar_producto', { p: {} }], ['equipo_invitar', { p_correo: 'z@z.zz', p_nombre: 'Zeta' }], ['usar_invitacion', { p_correo: 'a@inv.test', p_codigo: 'x' }], ['usuario_por_correo', { p_correo: 'a@inv.test' }]] as const) for (const c of [nuevo(), cli]) expect((await c.rpc(f, a)).error?.code, f).toBe('42501')
    expect((await eq.rpc('equipo_resumen')).error).toBeNull(); expect((await eq.rpc('equipo_invitar', { p_correo: 'z@z.zz', p_nombre: 'Zeta' })).error?.code).toBe('42501')
    await eq.from('equipo').update({ rol: 'admin' }).eq('correo', 'a@inv.test'); expect((await adm.from('equipo').select('rol').eq('correo', 'a@inv.test').single()).data!.rol).toBe('equipo')
  })
})
