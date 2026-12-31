'use server'
import { randomUUID } from 'node:crypto'
import { revalidatePath, revalidateTag, updateTag } from 'next/cache'
import { after } from 'next/server'
import { redirect } from 'next/navigation'
import sharp from 'sharp'
import { plano } from '@/lib/busqueda'
import { sesion } from '@/lib/db'
import { emitir } from '@/lib/comprobante'
import { armarCorreo, armarCotizacion, mandar, mandarHoja } from '@/lib/correos'
import { equipo, todas } from '@/lib/panel'

type R = { ok: boolean; error?: string; dato?: any }
const res = (error: { message: string; code?: string } | null, dato?: unknown): R => {
  if (!error) return { ok: true, dato }
  if (error.code !== 'P0001') console.error('panel', error.code, error.message)
  return { ok: false, error: error.code === 'P0001' ? error.message : error.code === '42501' ? 'No tienes permiso para esto.' : error.code === '23505' ? 'Ya existe uno igual.' : error.code === '23514' ? 'Hay un valor que no es válido.' : 'No se pudo guardar. Inténtalo otra vez.' }
}
const refrescar = () => {
  updateTag('catalogo'); revalidatePath('/', 'layout')
  // Si justo se estaba armando el catálogo, pudo guardarse con el dato anterior: se vence otra vez cuando esa lectura ya terminó.
  after(async () => { await new Promise(r => setTimeout(r, 2000)); revalidateTag('catalogo', { expire: 0 }); revalidatePath('/', 'layout') })
}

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

const FUNCIONES = ['equipo_estado', 'equipo_separar', 'equipo_envio', 'equipo_stock', 'equipo_crear_pedido', 'equipo_masivo', 'equipo_invitar', 'equipo_orden', 'equipo_crm', 'equipo_cotizar', 'equipo_cotizacion_estado', 'equipo_cotizacion_ordenes', 'equipo_clave_sync', 'equipo_responder_reclamo', 'equipo_guardar_ficha', 'equipo_enlazar', 'equipo_fecha_web'] as const
export async function llamar(fn: (typeof FUNCIONES)[number], args: Record<string, unknown>): Promise<R> {
  const { db } = await equipo(); if (!FUNCIONES.includes(fn)) return { ok: false, error: 'Acción no válida.' }
  const { data, error } = await db.rpc(fn, args); if (!error) refrescar(); return res(error, data)
}
/** Tablas de contenido que se editan directo. La base vuelve a revisar los permisos. */
const TABLAS: Record<string, { id: string; campos: string[] }> = {
  pedidos: { id: 'id', campos: ['nota_interna', 'orden_sp', 'cotizacion_ct', 'alerta_pago'] }, clientes: { id: 'id', campos: ['nota', 'nombre', 'celular'] }, resenas: { id: 'id', campos: ['visible', 'destacada'] },
  banners: { id: 'id', campos: ['grupo', 'titulo', 'subtitulo', 'boton', 'enlace', 'imagen', 'imagen_movil', 'video', 'color', 'posicion', 'orden', 'visible'] },
  cupones: { id: 'codigo', campos: ['codigo', 'tipo', 'valor', 'saldo', 'minimo', 'usos_max', 'vence', 'activo', 'nota'] }, productos: { id: 'id', campos: ['visible', 'destacado', 'orden'] },
  sinonimos: { id: 'termino', campos: ['termino', 'equivale'] }, zonas_envio: { id: 'distrito', campos: ['distrito', 'tarifa', 'gratis_desde'] }, ajustes: { id: 'clave', campos: ['valor'] },
  barcos: { id: 'slug', campos: ['imagen'] }, solicitudes: { id: 'id', campos: ['estado', 'cotizacion', 'nota'] }, avisos_stock: { id: 'id', campos: ['atendido'] }, consultas: { id: 'id', campos: ['atendida', 'nota'] }, saberes: { id: 'id', campos: ['tipo', 'pregunta', 'respuesta', 'activo', 'consulta_id'] }, equipo: { id: 'user_id', campos: ['rol', 'activo'] },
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
/** Permiso de un solo uso para que el navegador suba el video directo al almacenamiento: por aquí no pasan más de 4 MB. */
export async function permisoVideo(): Promise<R> {
  const { db } = await equipo(), nombre = randomUUID() + '.mp4', { data, error } = await db.storage.from('videos').createSignedUploadUrl(nombre)
  if (error) console.error('panel video', error.message)
  return error ? { ok: false, error: 'No se pudo preparar la subida.' } : { ok: true, dato: { subir: data.signedUrl, video: db.storage.from('videos').getPublicUrl(nombre).data.publicUrl } }
}
export type Opcion = { id: string; nombre: string; codigo: string; precio: number | null; stock: number; imagen: string | null; porCantidad: { desde: number; precio: number }[] }
export async function buscarVariantes(q: string): Promise<Opcion[]> {
  const { db } = await equipo(), ws = plano(q).split(/\s+/).filter(Boolean); if (!ws.length) return []
  return (await todas(db)).filter(v => { const t = plano(`${v.nombre} ${v.codigo}`); return ws.every(w => t.includes(w)) }).sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0)).slice(0, 12).map(({ id, nombre, codigo, precio, oferta, stock, imagen, cotizar, por_cantidad }) => ({ id, nombre, codigo, precio: cotizar ? null : oferta ?? precio, stock, imagen, porCantidad: por_cantidad }))
}
export type Cliente = { id: string; nombre: string; telefono: string | null; correo: string | null; tipo_doc: string | null; documento: string | null; direccion: string | null; clases: string | null }
/** Busca en el CRM por nombre, celular, correo o documento. */
export async function buscarClientes(q: string): Promise<Cliente[]> {
  const { db } = await equipo(), t = q.trim(), d = t.replace(/\D/g, ''), campos = 'id,nombre,telefono,correo,tipo_doc,documento,direccion,clases'
  let c = db.from('crm_clientes').select(campos).order('ultima_compra', { ascending: false, nullsFirst: false }).order('nombre').limit(12)
  if (t.includes('@')) c = c.ilike('correo', `%${t.replace(/[%_\\]/g, '\\$&')}%`)
  else if (d.length >= 4 && /^[\d\s+().-]+$/.test(t)) c = c.or(`telefono.ilike.%${d}%,documento.ilike.%${d}%`)
  else { const ws = plano(t).replace(/[^a-z0-9ñ ]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 6); if (!ws.length) return []; for (const w of ws) c = c.ilike('clave', `%${w}%`) }
  const { data, error } = await c; if (error) throw new Error(error.message); return data
}
export type Linea = { id: string; producto: string; codigo: string; proveedor: string; precio: number | null; stock: number | null; tipo: string; costo: number | null; web: boolean }
/** Busca en la lista del cotizador. Si el producto está en la web, manda el precio de la web. El costo solo llega a administradores. */
export async function buscarLista(q: string): Promise<Linea[]> {
  const { db } = await equipo(), ws = plano(q).replace(/[%_,()"\\*]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 8); if (!ws.length) return []
  let c = db.from('lista_precios').select('id,producto,codigo,proveedor,vigente,stock,tipo,producto_id,variante_id').order('orden').limit(20); for (const w of ws) c = c.ilike('busca', `%${w}%`)
  const { data } = await c; return conPrecio(db, data ?? [])
}
/** Lo que el cotizador tiene del producto que pidió el cliente; si eligió una opción, solo esa. */
export async function lineasDe(producto: string, detalle: string): Promise<Linea[]> {
  const { db } = await equipo(), { data: vs } = await db.from('variantes').select('id').eq('producto_id', producto), ids = [producto, ...(vs ?? []).map(v => v.id)]
  const campos = 'id,producto,codigo,proveedor,vigente,stock,tipo,producto_id,variante_id,variante', [a, b] = await Promise.all([db.from('lista_precios').select(campos).in('producto_id', ids).order('orden').limit(60), db.from('lista_precios').select(campos).in('variante_id', ids).order('orden').limit(60)])
  const l = [...new Map([...(a.data ?? []), ...(b.data ?? [])].map(x => [x.id, x])).values()], ws = plano(detalle).split(/[^a-z0-9]+/).filter(Boolean), justo = ws.length ? l.filter(x => { const t = plano(`${x.variante ?? ''} ${x.producto}`).split(/[^a-z0-9]+/); return ws.every(w => t.includes(w)) }) : []
  return conPrecio(db, justo.length ? justo : l)
}
async function conPrecio(db: Awaited<ReturnType<typeof equipo>>['db'], l: any[]): Promise<Linea[]> {
  const ids = l.map(x => x.variante_id ?? x.producto_id).filter(Boolean)
  const [{ data: v }, { data: d }, { data: k }] = await Promise.all([db.from('variantes').select('id,precio,oferta,productos!variantes_producto_id_fkey!inner(visible)').in('id', ids), db.from('disponible').select('variante_id,unidades').in('variante_id', ids), db.from('lista_costos').select('id,lima_real,lima').in('id', l.map(x => x.id))])
  const pv = new Map((v ?? []).filter((x: any) => x.productos.visible && x.precio !== null).map((x: any) => [x.id, Number(x.oferta ?? x.precio)])), st = new Map((d ?? []).map(x => [x.variante_id, x.unidades])), co = new Map((k ?? []).map(x => [x.id, x.lima_real ?? x.lima]))
  return l.map(x => { const i = x.variante_id ?? x.producto_id ?? '', web = pv.has(i); return { id: x.id, producto: x.producto, codigo: x.codigo, proveedor: x.proveedor ?? '', precio: pv.get(i) ?? (x.vigente === null ? null : Number(x.vigente)), stock: st.get(i) ?? x.stock, tipo: x.tipo ?? '', costo: co.has(x.id) && co.get(x.id) !== null ? Number(co.get(x.id)) : null, web } })
}
/** En modo de prueba el correo va SIEMPRE a la dirección de prueba, nunca al cliente. */
export async function enviarCorreo(id: number): Promise<R> {
  const { db } = await equipo(), [{ data: c }, { data: a }] = await Promise.all([db.from('correos').select('*,pedidos(*,pedido_items(*))').eq('id', id).maybeSingle(), db.from('ajustes').select('valor').eq('clave', 'modo_prueba').maybeSingle()])
  if (!c) return { ok: false, error: 'No se encontró el correo.' }; const prueba = a?.valor !== false, para = prueba ? process.env.CORREO_PRUEBA : c.pedidos.correo
  if (!process.env.RESEND_API_KEY || !process.env.CORREO_DESDE || !para) return { ok: false, error: 'Falta conectar el servicio de correo.' }
  const m = armarCorreo(c.pedidos, c.tipo), error = await mandar(para, (prueba ? '[PRUEBA] ' : '') + m.asunto, m.html, `correo-${id}-${Date.now()}`)
  await db.from('correos').update(error ? { estado: 'error', error } : { estado: 'enviado', enviado_a: para, error: null, enviado_en: new Date().toISOString() }).eq('id', id); revalidatePath('/panel/correos'); return error ? { ok: false, error } : { ok: true }
}
/** Manda la cotización con el texto que el equipo revisó. En modo de prueba va a la dirección de prueba y no cambia el estado. */
export async function enviarCotizacion(numero: string, asunto: string, texto: string): Promise<R> {
  const { db } = await equipo(), [{ data: c }, { data: a }] = await Promise.all([db.from('cotizaciones').select('numero,correo,estado,origen').eq('numero', numero).maybeSingle(), db.from('ajustes').select('valor').eq('clave', 'modo_prueba').maybeSingle()])
  if (!c || c.origen !== 'panel') return { ok: false, error: 'No se encontró la cotización.' }; if (c.estado === 'Anulada') return { ok: false, error: 'La cotización está anulada.' }
  if (!asunto.trim() || texto.trim().length < 10) return { ok: false, error: 'Escribe el asunto y el mensaje.' }
  const prueba = a?.valor !== false, para = prueba ? process.env.CORREO_PRUEBA : c.correo; if (!process.env.RESEND_API_KEY || !process.env.CORREO_DESDE || !para) return { ok: false, error: 'Falta conectar el servicio de correo. Mientras tanto, usa «Abrir en Gmail».' }
  const e = await mandar(para, (prueba ? '[PRUEBA] ' : '') + asunto.trim().slice(0, 200), armarCotizacion(texto.slice(0, 8000)), `cotizacion-${numero}-${Date.now()}`); if (e) return { ok: false, error: e }
  if (!prueba && c.estado === 'Borrador') { const r = await db.rpc('equipo_cotizacion_estado', { p_numero: numero, p_estado: 'Enviada' }); if (r.error) return res(r.error) }
  revalidatePath(`/panel/cotizaciones/${numero}`); return { ok: true, dato: prueba ? 'Enviado a la dirección de prueba.' : `Enviado a ${para}.` }
}
/** Solo contra la cuenta demo de Nubefact: no llega a SUNAT con valor legal. */
export async function emitirDemo(id: number): Promise<R> {
  const { db, yo } = await equipo(); if (yo.rol !== 'admin') return { ok: false, error: 'Solo un administrador.' }
  if (!process.env.NUBEFACT_RUTA || !process.env.NUBEFACT_TOKEN || process.env.NUBEFACT_DEMO !== 'si') return { ok: false, error: 'Falta conectar la cuenta demo de Nubefact.' }
  const { data: c } = await db.from('comprobantes').select('*,pedidos(*,pedido_items(*))').eq('id', id).maybeSingle(); if (!c || c.estado !== 'prueba') return { ok: false, error: 'Solo se prueban comprobantes de prueba.' }
  const serie = c.tipo === 'factura' ? process.env.NUBEFACT_SERIE_FACTURA || 'FFF1' : process.env.NUBEFACT_SERIE_BOLETA || 'BBB1', n = await db.rpc('equipo_numerar', { p_id: id, p_serie: serie }); if (n.error) return res(n.error)
  const r = await emitir({ tipo: c.tipo, serie, numero: n.data, pedido: c.pedidos }, c.intentos > 0); await db.rpc('equipo_comprobante', { p_id: id, p_enlace: r.enlace ?? null, p_error: r.error ?? null, p_sunat: r.sunat ?? null }); revalidatePath('/panel/comprobantes'); return r.error ? { ok: false, error: r.error } : { ok: true }
}
/** Copia de la hoja que pidió el consumidor. */
export async function copiaReclamo(id: string): Promise<R> {
  const { db } = await equipo(), { data } = await db.from('reclamos').select('*').eq('id', id).maybeSingle(); if (!data) return { ok: false, error: 'No se encontró la hoja.' }
  const error = await mandarHoja(data); await db.rpc('reclamo_copia', { p_id: id, p_error: error }); revalidatePath('/panel/reclamos'); return error ? { ok: false, error } : { ok: true }
}
