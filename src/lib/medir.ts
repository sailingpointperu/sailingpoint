import { unidad } from './reglas'
import type { Tramo } from './tipos'
/** Avisa a Google Analytics. Si la medición no está encendida, no hace nada. Nunca lleva nombre, correo ni celular. */
export const medir = (evento: string, datos: Record<string, unknown> = {}) => { try { (window as any).gtag?.('event', evento, datos) } catch { /* la medición no debe frenar una compra */ } }
export const articulo = (i: { id: string; nombre: string; precio: number; cantidad: number; detalle?: string; porCantidad?: Tramo[] }) => ({ item_id: i.id, item_name: i.nombre, price: unidad(i), quantity: i.cantidad, ...(i.detalle ? { item_variant: i.detalle } : {}) })
/** El enlace de un pedido o de una hoja de reclamación es privado: a Google solo le llega la sección. */
export const rutaMedible = (r: string) => r.replace(/^\/(pedido|libro-de-reclamaciones)\/.*/, '/$1')
