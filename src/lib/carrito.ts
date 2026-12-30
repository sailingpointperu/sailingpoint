'use client'
import { useSyncExternalStore } from 'react'
import { articulo, medir } from './medir'
import { unidad } from './reglas'
import type { Item } from './tipos'
const K = 'sp_carrito', vacio: Item[] = []
let items: Item[] = vacio, listo = false
const oyentes = new Set<() => void>()
const leer = () => { try { const x = JSON.parse(localStorage.getItem(K) ?? '[]'); items = Array.isArray(x) ? x : vacio } catch { items = vacio } }
const avisar = () => oyentes.forEach(f => f())
const guardar = (n: Item[]) => { items = n; try { localStorage.setItem(K, JSON.stringify(n)) } catch { /* sin almacenamiento: el carrito dura esta visita */ } avisar() }
if (typeof window !== 'undefined') window.addEventListener('storage', e => { if (e.key === K) { leer(); avisar() } })
const suscribir = (f: () => void) => { oyentes.add(f); if (!listo) { listo = true; leer(); f() } return () => { oyentes.delete(f) } }
export const useCarrito = () => useSyncExternalStore(suscribir, () => items, () => vacio)
export const enCarrito = (id: string) => { if (!listo) { leer(); listo = true } return items.find(i => i.id === id)?.cantidad ?? 0 }
export const agregar = (n: Item) => { if (!listo) { leer(); listo = true } const y = items.find(i => i.id === n.id); guardar(y ? items.map(i => i.id === n.id ? { ...n, cantidad: i.cantidad + n.cantidad } : i) : [...items, n]); medir('add_to_cart', { currency: 'USD', value: unidad(n) * n.cantidad, items: [articulo(n)] }); window.dispatchEvent(new CustomEvent('sp:agregado', { detail: n })) }
export const cambiar = (id: string, cantidad: number) => guardar(cantidad < 1 ? items.filter(i => i.id !== id) : items.map(i => i.id === id ? { ...i, cantidad } : i))
export const vaciar = () => guardar([])
export const guardarLocal = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* opcional */ } }
export const leerLocal = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? d } catch { return d } }
