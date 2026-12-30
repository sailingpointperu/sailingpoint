'use client'
import { revisarCarrito } from './acciones'
import { agregar, cambiar, enCarrito } from './carrito'
import { sinStock } from './reglas'
import type { Item } from './tipos'
type Resultado = { error: string; maximo?: number | null }
let cola: Promise<unknown> = Promise.resolve()
/** De a uno por vez: dos toques seguidos no deben pasar con la misma cuenta. */
const enFila = <T,>(f: () => Promise<T>) => { const r = cola.then(f, f); cola = r.catch(() => {}); return r }
// Si no hay conexión se deja pasar: el carrito y el pago vuelven a revisar.
const revisar = async (id: string, total: number, ya: number, metros: boolean): Promise<Resultado> => { const r = (await revisarCarrito([{ id, cantidad: total }]).catch(() => []))[0]; return r && !r.alcanza ? { error: sinStock(r.maximo, ya, metros), maximo: r.maximo } : { error: '' } }
/** Agrega solo si alcanza el stock, contando lo que ya está en el carrito. */
export const agregarSiHay = (n: Item) => enFila(async () => { const ya = enCarrito(n.id), r = await revisar(n.id, ya + n.cantidad, ya, n.porMetro); if (!r.error) agregar(n); return r })
export const sumarUno = (i: Item) => enFila(async () => { const ya = enCarrito(i.id); if (!ya) return { error: '' } as Resultado; const r = await revisar(i.id, ya + 1, 0, i.porMetro); if (!r.error) cambiar(i.id, ya + 1); return r })
