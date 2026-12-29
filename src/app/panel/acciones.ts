'use server'
import { randomUUID } from 'node:crypto'
import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import sharp from 'sharp'
import { plano } from '@/lib/busqueda'
import { sesion } from '@/lib/db'
import { equipo, todas } from '@/lib/panel'

type R = { ok: boolean; error?: string; dato?: any }
const res = (error: { message: string; code?: string } | null, dato?: unknown): R => {
  if (!error) return { ok: true, dato }
  if (error.code !== 'P0001') console.error('panel', error.code, error.message)
  return { ok: false, error: error.code === 'P0001' ? error.message : error.code === '42501' ? 'No tienes permiso para esto.' : error.code === '23505' ? 'Ya existe uno igual.' : error.code === '23514' ? 'Hay un valor que no es válido.' : 'No se pudo guardar. Inténtalo otra vez.' }
}
const refrescar = () => { updateTag('catalogo'); revalidatePath('/', 'layout') }

export async function entrar(correo: string, clave: string): Promise<R> {
  const db = await sesion(); const { error } = await db.auth.signInWithPassword({ email: correo.trim(), password: clave })
  if (error) return { ok: false, error: 'El correo o la contraseña no coinciden.' }
  const { data } = await db.rpc('es_equipo'); if (!data) { await db.auth.signOut({ scope: 'local' }); return { ok: false, error: 'Esta cuenta no es del equipo.' } }
  return { ok: true }
}
export async function activar(correo: string, codigo: string, clave: string): Promise<R> {
  const r = await fetch(process.env.SUPABASE_URL + '/functions/v1/activar-equipo', { method: 'POST', headers: { 'content-type': 'application/json', apikey: process.env.SUPABASE_PUBLICA! }, body: JSON.stringify({ correo, codigo, clave }) }).catch(() => null)
  const x = await r?.json().catch(() => null); return r?.ok ? entrar(correo, clave) : { ok: false, error: x?.error ?? 'No se pudo activar la cuenta.' }
}
export async function salirPanel() { const db = await sesion(); await db.auth.signOut({ scope: 'local' }); redirect('/panel/entrar') }

const FUNCIONES = ['equipo_estado', 'equipo_separar', 'equipo_envio', 'equipo_stock', 'equipo_crear_pedido', 'equipo_guardar_producto', 'equipo_masivo', 'equipo_invitar'] as const
export async function llamar(fn: (typeof FUNCIONES)[number], args: Record<string, unknown>): Promise<R> {
  const { db } = await equipo(); if (!FUNCIONES.includes(fn)) return { ok: false, error: 'Acción no válida.' }
  const { data, error } = await db.rpc(fn, args); if (!error) refrescar(); return res(error, data)
}
/** Tablas de contenido que se editan directo. La base vuelve a revisar los permisos. */
const TABLAS: Record<string, { id: string; campos: string[] }> = {
  pedidos: { id: 'id', campos: ['nota_interna', 'orden_sp', 'cotizacion_ct'] }, clientes: { id: 'id', campos: ['nota', 'nombre', 'celular'] }, resenas: { id: 'id', campos: ['visible', 'destacada'] },
  banners: { id: 'id', campos: ['grupo', 'titulo', 'subtitulo', 'boton', 'enlace', 'imagen', 'imagen_movil', 'color', 'posicion', 'orden', 'visible'] },
  cupones: { id: 'codigo', campos: ['codigo', 'tipo', 'valor', 'saldo', 'minimo', 'usos_max', 'vence', 'activo', 'nota'] }, productos: { id: 'id', campos: ['visible', 'destacado', 'orden'] },
  sinonimos: { id: 'termino', campos: ['termino', 'equivale'] }, zonas_envio: { id: 'distrito', campos: ['distrito', 'tarifa', 'gratis_desde'] }, ajustes: { id: 'clave', campos: ['valor'] },
  avisos_stock: { id: 'id', campos: ['atendido'] }, equipo: { id: 'user_id', campos: ['rol', 'activo'] },
}
export async function guardar(tabla: string, id: string | number | null, valores: Record<string, unknown>): Promise<R> {
  const { db, yo } = await equipo(), t = Object.hasOwn(TABLAS, tabla) ? TABLAS[tabla] : null; if (!t) return { ok: false, error: 'Tabla no válida.' }
  if (tabla === 'equipo' && id === yo.user_id) return { ok: false, error: 'No puedes cambiar tu propio acceso.' }
  const v = Object.fromEntries(Object.entries(valores).filter(([k]) => t.campos.includes(k)))
  const r = id === null ? await db.from(tabla).insert(v).select(t.id) : await db.from(tabla).update(v).eq(t.id, id).select(t.id)
  if (!r.error && !r.data?.length) return { ok: false, error: 'No tienes permiso para esto.' }
  if (!r.error) refrescar(); return res(r.error)
}
export async function quitar(tabla: 'sinonimos' | 'zonas_envio' | 'banners', id: string | number): Promise<R> {
  const { db } = await equipo(); if (!['sinonimos', 'zonas_envio', 'banners'].includes(tabla)) return { ok: false, error: 'Tabla no válida.' }
  const { error } = await db.from(tabla).delete().eq(TABLAS[tabla].id, id); if (!error) refrescar(); return res(error)
}
export async function subirFoto(f: FormData): Promise<R> {
  const { db } = await equipo(), a = f.get('foto'); if (!(a instanceof File) || !a.size) return { ok: false, error: 'Elige una foto.' }
  let webp: Buffer
  try { webp = await sharp(Buffer.from(await a.arrayBuffer()), { limitInputPixels: 60_000_000 }).rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer() } catch { return { ok: false, error: 'Ese archivo no es una foto válida.' } }
  const nombre = randomUUID() + '.webp', { error } = await db.storage.from('fotos').upload(nombre, webp, { contentType: 'image/webp', cacheControl: '31536000' })
  return error ? { ok: false, error: 'No se pudo subir la foto.' } : { ok: true, dato: db.storage.from('fotos').getPublicUrl(nombre).data.publicUrl }
}
export type Opcion = { id: string; nombre: string; codigo: string; precio: number | null; stock: number; imagen: string | null }
export async function buscarVariantes(q: string): Promise<Opcion[]> {
  const { db } = await equipo(), ws = plano(q).split(/\s+/).filter(Boolean); if (!ws.length) return []
  return (await todas(db)).filter(v => { const t = plano(`${v.nombre} ${v.codigo}`); return ws.every(w => t.includes(w)) }).sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0)).slice(0, 12).map(({ id, nombre, codigo, precio, oferta, stock, imagen, cotizar }) => ({ id, nombre, codigo, precio: cotizar ? null : oferta ?? precio, stock, imagen }))
}
