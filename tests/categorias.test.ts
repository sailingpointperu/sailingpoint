import { describe, expect, it } from 'vitest'
import { arbol, enlace, esGrupo, principales } from '../src/lib/categorias'
const cs = [['vestir', null], ['ropa', 'vestir'], ['licras', 'ropa'], ['polos', 'ropa'], ['chalecos', 'vestir'], ['botes', null], ['lanchas', 'botes'], ['vacia', null]].map(([slug, padre]) => ({ slug: slug!, nombre: slug!, padre }))
describe('categorías en tres niveles', () => {
  it('distingue grupos de categorías', () => { expect(esGrupo(cs, cs[0])).toBe(true); expect(esGrupo(cs, cs[5])).toBe(false); expect(principales(cs).map(c => c.slug)).toEqual(['ropa', 'chalecos', 'botes', 'vacia']) })
  it('arma enlaces sin el grupo, para no romper los de siempre', () => { expect(['vestir', 'ropa', 'licras', 'lanchas'].map(s => enlace(cs, cs.find(c => c.slug === s)!))).toEqual(['/categoria/vestir', '/categoria/ropa', '/categoria/ropa/licras', '/categoria/botes/lanchas']) })
  it('solo muestra lo que tiene productos', () => { expect(arbol(cs, [{ categoria: 'ropa', subcategoria: 'licras' }])).toEqual([{ nombre: 'vestir', href: '/categoria/vestir', hijos: [{ nombre: 'ropa', href: '/categoria/ropa', hijos: [{ nombre: 'licras', href: '/categoria/ropa/licras', hijos: [] }] }] }]) })
})
