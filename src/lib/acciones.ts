'use server'
import { headers } from 'next/headers'
import { after } from 'next/server'
import { avisarSolicitud, mandarHoja } from './correos'
import { publico, sesion } from './db'
import type { Reclamo } from './reclamos'
import type { Pedido } from './tipos'

type R<T> = { ok: true; dato: T } | { ok: false; error: string }
const falla = (e: { message: string; code?: string }): { ok: false; error: string } => ({ ok: false, error: e.code === 'P0001' ? e.message : 'No se pudo completar. Inténtalo otra vez o escríbenos por WhatsApp.' })

const MUCHO = { ok: false as const, error: 'Hiciste muchos intentos hoy. Escríbenos por WhatsApp y te ayudamos.' }
/** Límite diario por visitante. Si el control falla, no frena la compra: la base mantiene su tope general. */
async function permiso(que: 'pedido' | 'cupon' | 'aviso' | 'codigo' | 'resena' | 'reclamo' | 'cotizar') { const { data } = await publico().rpc('permiso', { p_que: que, p_visitante: (await headers()).get('x-real-ip') ?? 'local' }); return data !== false }

export async function crearPedido(p: Record<string, unknown>): Promise<R<{ token: string }>> {
  if (!await permiso('pedido')) return MUCHO
  const { data, error } = await publico().rpc('crear_pedido', { p }); return error ? falla(error) : { ok: true, dato: { token: data.token } }
}
export async function verCupon(codigo: string, sub: number, env: number): Promise<R<number>> {
  if (!await permiso('cupon')) return MUCHO
  const { data, error } = await publico().rpc('ver_cupon', { p_codigo: codigo.slice(0, 40), p_sub: sub, p_env: env }); return error ? falla(error) : { ok: true, dato: Number(data) }
}
export async function revisarCarrito(items: { id: string; cantidad: number }[]): Promise<{ id: string; alcanza: boolean; maximo: number | null }[]> {
  const { data } = await publico().rpc('verificar_carrito', { items }); return data ?? []
}
export async function simularPago(token: string, aprobado: boolean): Promise<R<boolean>> {
  const { data, error } = await publico().rpc('simular_pago', { p_token: token, p_aprobado: aprobado }); return error ? falla(error) : { ok: true, dato: data }
}
export async function completarDocumento(token: string, documento: string, numero: string): Promise<R<null>> {
  const { error } = await publico().rpc('completar_documento', { p_token: token, p_documento: documento, p_numero: numero }); return error ? falla(error) : { ok: true, dato: null }
}
export async function dejarResena(token: string, estrellas: number, texto: string): Promise<R<boolean>> {
  if (!await permiso('resena')) return MUCHO
  const { data, error } = await publico().rpc('dejar_resena', { p_token: token, p_estrellas: estrellas, p_texto: texto }); return error ? falla(error) : { ok: true, dato: data }
}
export async function pedirAviso(producto: string, correo: string): Promise<R<null>> {
  if (!await permiso('aviso')) return MUCHO
  const { error } = await publico().rpc('pedir_aviso', { p_producto: producto, p_correo: correo }); return error ? falla(error) : { ok: true, dato: null }
}
/** Queda en el panel; si el correo está conectado, además avisa al equipo. */
export async function pedirCotizacion(p: { nombre: string; correo: string; celular: string; producto: string; detalle: string; cantidad: string; mensaje: string }): Promise<R<null>> {
  if (!await permiso('cotizar')) return MUCHO
  const { data, error } = await publico().rpc('pedir_cotizacion', { p }); if (error) return falla(error)
  after(() => avisarSolicitud(Number(data), p)); return { ok: true, dato: null }
}
export type MisDatos = Record<'correo' | 'entrega' | 'medio' | 'comprobante' | 'nombre' | 'celular' | 'distrito' | 'direccion' | 'referencia' | 'ciudad' | 'documento' | 'tipo' | 'ruc' | 'razon' | 'fiscal', string>
/** Datos guardados de quien ya confirmó su correo con un código. Nadie más los recibe. */
export async function misDatos(): Promise<MisDatos | null> { const { data } = await (await sesion()).rpc('mis_datos'); return data ?? null }
export async function verPedidos(tokens: string[]): Promise<Pedido[]> {
  const db = publico(); const r = await Promise.all(tokens.slice(0, 10).map(t => db.rpc('ver_pedido', { p_token: t }))); return r.map(x => x.data).filter(Boolean)
}
export async function pedirCodigo(correo: string): Promise<R<null>> {
  if (!await permiso('codigo')) return MUCHO
  const db = await sesion(); const { error } = await db.auth.signInWithOtp({ email: correo.trim() })
  return error ? { ok: false, error: 'No pudimos enviar el código a ese correo.' } : { ok: true, dato: null }
}
export async function entrarConCodigo(correo: string, codigo: string): Promise<R<null>> {
  const db = await sesion(); const { error } = await db.auth.verifyOtp({ email: correo.trim(), token: codigo.trim(), type: 'email' })
  return error ? { ok: false, error: 'El código no es válido o ya venció.' } : { ok: true, dato: null }
}
export async function miCuenta(): Promise<{ correo: string; pedidos: Pedido[] } | null> {
  const db = await sesion(); const { data } = await db.auth.getUser(); if (!data.user) return null
  const { data: pedidos } = await db.rpc('mis_pedidos'); return { correo: data.user.email ?? '', pedidos: pedidos ?? [] }
}
export async function salir() { const db = await sesion(); await db.auth.signOut({ scope: 'local' }) }
/** Registra la hoja y, si la pidió, le manda su copia sin hacerlo esperar. */
export async function crearReclamo(p: unknown): Promise<R<string>> {
  if (!await permiso('reclamo')) return { ok: false, error: 'Hoy ya registraste varias hojas desde este equipo. Escríbenos por WhatsApp o correo y la registramos contigo.' }
  const db = publico(), { data, error } = await db.rpc('crear_reclamo', { p }); if (error) return falla(error)
  after(async () => { const { data: r } = await db.rpc('ver_reclamo', { p_id: data }); if ((r as Reclamo | null)?.quiere_copia) await db.rpc('reclamo_copia', { p_id: data, p_error: await mandarHoja(r as Reclamo) }) })
  return { ok: true, dato: data as string }
}
