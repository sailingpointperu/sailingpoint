import type { Categoria, Producto } from './tipos'
export type Nodo = { nombre: string; href: string; hijos: Nodo[] }
/** Tres niveles: grupo > categoría > tipo. El producto guarda los dos últimos; «Botes» es categoría sin grupo. */
type C = Pick<Categoria, 'slug' | 'nombre' | 'padre'>
const hijos = <T extends C>(cs: T[], s: string) => cs.filter(h => h.padre === s)
export const esGrupo = (cs: C[], c: C) => !c.padre && hijos(cs, c.slug).some(h => cs.some(n => n.padre === h.slug))
export const principales = <T extends C>(cs: T[]) => cs.filter(c => { const p = cs.find(x => x.slug === c.padre); return c.padre ? !!p && esGrupo(cs, p) : !esGrupo(cs, c) })
export const enlace = (cs: C[], c: C) => { const p = cs.find(x => x.slug === c.padre); return `/categoria/${p && !esGrupo(cs, p) ? p.slug + '/' : ''}${c.slug}` }
/** Solo lo que tiene productos publicados. */
export function arbol(cs: C[], productos: Pick<Producto, 'categoria' | 'subcategoria'>[]): Nodo[] {
  const usados = new Set(productos.flatMap(p => [p.categoria, p.subcategoria])), nodo = (c: C): Nodo => ({ nombre: c.nombre, href: enlace(cs, c), hijos: hijos(cs, c.slug).map(h => ({ h, n: nodo(h) })).filter(({ h, n }) => n.hijos.length || usados.has(h.slug)).map(x => x.n) })
  return cs.filter(c => !c.padre).map(c => ({ c, n: nodo(c) })).filter(({ c, n }) => n.hijos.length || usados.has(c.slug)).map(x => x.n)
}
