import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { sesion } from './db'

export const equipo = cache(async () => {
  const db = await sesion(), { data } = await db.auth.getUser()
  if (!data.user) redirect('/panel/entrar')
  const { data: yo } = await db.from('equipo').select('user_id,nombre,correo,rol,activo').eq('user_id', data.user.id).maybeSingle()
  if (!yo?.activo) redirect('/panel/entrar')
  return { db, yo: yo as { user_id: string; nombre: string; correo: string; rol: 'admin' | 'equipo' } }
})
/** Supabase entrega como máximo 1.000 filas por consulta. */
export async function filas<T>(pedir: (a: number, b: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = []
  for (let a = 0; ; a += 1000) { const { data, error } = await pedir(a, a + 999); if (error) throw new Error(error.message); const l = data as T[]; out.push(...l); if (l.length < 1000) return out }
}
export type Fila = { id: string; producto_id: string; nombre: string; codigo: string; precio: number | null; oferta: number | null; stock: number; aviso: number; imagen: string | null; visible: boolean; cotizar: boolean; categoria: string | null; kit: boolean; por_cantidad: { desde: number; precio: number }[] }
export async function todas(db: SupabaseClient): Promise<Fila[]> {
  const [vs, disp, kits] = await Promise.all([
    filas<any>((a, b) => db.from('variantes').select('id,producto_id,opciones,precio,oferta,imagen,orden,productos!variantes_producto_id_fkey!inner(nombre,opciones,visible,cotizar,categoria,imagenes,por_cantidad),inventario(codigo,stock,aviso_minimo)').eq('visible', true).order('producto_id').order('orden').order('id').range(a, b)),
    filas<any>((a, b) => db.from('disponible').select('variante_id,unidades').order('variante_id').range(a, b)),
    filas<any>((a, b) => db.from('kits').select('producto_id').order('producto_id').range(a, b)),
  ])
  const u = new Map(disp.map(d => [d.variante_id, d.unidades])), k = new Set(kits.map(x => x.producto_id))
  return vs.map(v => { const p = v.productos, d = p.opciones.map((o: any) => o.valores.find((x: any) => x.id === v.opciones[o.id])?.nombre).filter(Boolean).join(' · ')
    return { id: v.id, producto_id: v.producto_id, nombre: p.nombre + (d ? ` · ${d}` : ''), codigo: v.inventario?.codigo ?? '', precio: v.precio, oferta: v.oferta, stock: u.get(v.id) ?? 0, aviso: v.inventario?.aviso_minimo ?? 0, imagen: v.imagen ?? p.imagenes[0] ?? null, visible: p.visible, cotizar: p.cotizar, categoria: p.categoria, kit: k.has(v.producto_id), por_cantidad: p.por_cantidad } })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }))
}
export type Unidad = { id: string; clave: string; pedido: string; codigo: string; producto: string; color: string; talla: string; personalizacion: string; cantidad: number; ordenes: string[]; cliente: string; estado: 'libre' | 'reservado' | 'dudoso'; nota: string }
export const ESTADO_UNIDAD: Record<string, string> = { libre: 'Libre', reservado: 'Reservado', dudoso: 'Por confirmar' }
export const varianteDe = (u: Unidad) => [u.color, u.talla, u.personalizacion && `Personalizado: ${u.personalizacion}`].filter(Boolean).join(' / ')
/** Importaciones que siguen en curso y sus unidades. Las archivadas no se muestran. */
export async function enCamino(db: SupabaseClient) {
  const [{ data: p, error }, u] = await Promise.all([db.from('importaciones').select('*').order('orden'), filas<Unidad>((a, b) => db.from('importacion_unidades').select('*').order('orden').order('id').range(a, b))]); if (error) throw new Error(error.message)
  const pedidos = p.filter(x => !/^archivad/i.test(x.estado)), ok = new Set(pedidos.map(x => x.pedido)); return { pedidos, unidades: u.filter(x => ok.has(x.pedido)) }
}
export const ESTADO_ORDEN = ['Interesado', 'Armando grupo', 'Grupo consolidado', 'Producción retrasada', 'Importación confirmada', 'Retraso logístico', 'En almacén', 'Entregado', 'CANCELADO']
export const PROVEEDORES = ['Optiparts', 'NOB', 'E6', 'Winner', 'V.elo', 'ZIM', 'VELA SAILING', '2da', 'Por definir']
export const sello = (e: string) => e.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '-')
export const camposOrden = (o?: any): import('@/components/panel/Accion').Campo[] => [
  { k: 'cliente', t: 'Cliente', v: o?.cliente, req: true }, { k: 'whatsapp', t: 'WhatsApp', v: o?.whatsapp }, { k: 'correo', t: 'Correo', tipo: 'email', v: o?.correo },
  { k: 'proveedor', t: 'Proveedor', v: o?.proveedor, op: [['', 'Por completar'], ...[...new Set([...PROVEEDORES, o?.proveedor].filter(Boolean))].map(x => [x, x] as [string, string])] }, { k: 'estado', t: 'Estado', v: o?.estado ?? 'Interesado', op: ESTADO_ORDEN.map(x => [x, x]) }, { k: 'pagado', t: 'Pagado %', tipo: 'pct', paso: '1', v: Math.round((o?.pagado ?? 0) * 100) }, { k: 'valor', t: 'Valor total US$', tipo: 'number', v: o?.valor },
  { k: 'fin_produccion', t: 'Fin de producción', tipo: 'date', v: o?.fin_produccion }, { k: 'medio', t: 'Importación', v: o?.medio, op: [['', 'Por definir'], ['Aéreo', 'Aéreo'], ['Marítimo', 'Marítimo']] }, { k: 'eta', t: 'Llegada estimada a Perú', tipo: 'date', v: o?.eta }, { k: 'responsable', t: 'Responsable', v: o?.responsable, op: [['', 'Sin asignar'], ['Renzo', 'Renzo'], ['Cate', 'Cate'], ['Sergio', 'Sergio']] }, { k: 'cotizacion', t: 'Cotización', v: o?.cotizacion }, { k: 'en_tiendada', t: 'Ya está en Tiendada', tipo: 'si', v: o?.en_tiendada },
  { k: 'productos', t: 'Productos, uno por línea: cantidad × producto – variante (código)', tipo: 'area', v: o?.productos }, { k: 'comentarios', t: 'Comentarios (solo equipo)', tipo: 'area', v: o?.comentarios }]
export const camposCliente = (x?: any): import('@/components/panel/Accion').Campo[] => [{ k: 'nombre', t: 'Nombre o razón social', v: x?.nombre, req: true }, { k: 'telefono', t: 'Teléfono', v: x?.telefono }, { k: 'correo', t: 'Correo', tipo: 'email', v: x?.correo }, { k: 'tipo_doc', t: 'Documento', v: x?.tipo_doc, op: [['', '—'], ['DNI', 'DNI'], ['RUC', 'RUC'], ['CE', 'Carné de extranjería']] }, { k: 'documento', t: 'Número', v: x?.documento }, { k: 'categoria', t: 'Categoría', v: x?.categoria }, { k: 'clases', t: 'Clases que navega', v: x?.clases }, { k: 'contacto', t: 'Persona de contacto', v: x?.contacto }, { k: 'ciudad', t: 'Ciudad o país', v: x?.ciudad }, { k: 'direccion', t: 'Dirección', v: x?.direccion }, { k: 'notas', t: 'Notas (solo equipo)', tipo: 'area', v: x?.notas }]
