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
export type Fila = { id: string; producto_id: string; nombre: string; codigo: string; precio: number | null; oferta: number | null; stock: number; aviso: number; imagen: string | null; visible: boolean; cotizar: boolean; categoria: string | null; kit: boolean }
export async function todas(db: SupabaseClient): Promise<Fila[]> {
  const [vs, disp, kits] = await Promise.all([
    filas<any>((a, b) => db.from('variantes').select('id,producto_id,opciones,precio,oferta,imagen,orden,productos!variantes_producto_id_fkey!inner(nombre,opciones,visible,cotizar,categoria,imagenes),inventario(codigo,stock,aviso_minimo)').eq('visible', true).order('producto_id').order('orden').order('id').range(a, b)),
    filas<any>((a, b) => db.from('disponible').select('variante_id,unidades').order('variante_id').range(a, b)),
    filas<any>((a, b) => db.from('kits').select('producto_id').order('producto_id').range(a, b)),
  ])
  const u = new Map(disp.map(d => [d.variante_id, d.unidades])), k = new Set(kits.map(x => x.producto_id))
  return vs.map(v => { const p = v.productos, d = p.opciones.map((o: any) => o.valores.find((x: any) => x.id === v.opciones[o.id])?.nombre).filter(Boolean).join(' · ')
    return { id: v.id, producto_id: v.producto_id, nombre: p.nombre + (d ? ` · ${d}` : ''), codigo: v.inventario?.codigo ?? '', precio: v.precio, oferta: v.oferta, stock: u.get(v.id) ?? 0, aviso: v.inventario?.aviso_minimo ?? 0, imagen: v.imagen ?? p.imagenes[0] ?? null, visible: p.visible, cotizar: p.cotizar, categoria: p.categoria, kit: k.has(v.producto_id) } })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }))
}
