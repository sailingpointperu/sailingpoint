import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buscar, distancia } from '@/lib/busqueda'
import type { Catalogo } from '@/lib/tipos'

const d = JSON.parse(readFileSync('datos/catalogo.json', 'utf8'))
const sql = readFileSync('supabase/migrations/20261229000002_datos_y_carga.sql', 'utf8')
const sinonimos = Object.fromEntries([...sql.split('insert into public.sinonimos')[1].split(';')[0].matchAll(/\('([^']+)','([^']+)'\)/g)].map(m => [m[1], m[2]]))
const cat = { ...d, sinonimos, categorias: d.categorias.flatMap((c: any) => [c, ...c.hijos]), productos: d.productos.map((p: any) => ({ ...p, porMetro: p.por_metro, variantes: p.variantes.map((v: any) => ({ ...v, hay: true })) })) } as Catalogo

// búsqueda → texto que debe aparecer en el nombre de alguno de los 5 primeros
const casos: [string, RegExp][] = [
  ['obtimist', /optimist/i], ['optimits vela', /optimist/i], ['vela opti', /vela.*optimist|optimist.*vela/i], ['ratchett', /ratchet/i], ['rachet 40', /ratchet.*40/i], ['ratched harken', /ratchet.*harken/i],
  ['laser vela', /vela.*ilca/i], ['cinchas laser', /bandas/i], ['lingas optimist', /bandas/i], ['bandas ilca', /bandas/i], ['extencion ilca', /extensi/i], ['extension optimist', /extensi/i], ['caña optimist', /caña/i], ['cana sunfish', /caña/i],
  ['chaleco', /chaleco/i], ['salvavidas', /chaleco/i], ['chalecco nob', /chaleco/i], ['chaleco kite', /kite/i], ['licra', /licra/i], ['lycra manga larga', /licra manga larga/i], ['rashguard', /licra/i], ['neopreno', /neopreno/i], ['wetsuit', /neopreno/i], ['neopeno', /neopreno/i],
  ['botas', /botas/i], ['guantes', /guantes/i], ['gorra', /gorro/i], ['visera', /visera/i], ['casaca', /casaca/i], ['cortaviento', /cortaviento/i], ['pantalon', /pant/i], ['short', /short/i], ['mochila', /mochila|dry/i], ['dry bag', /dry ?bag/i], ['maleta ruedas', /maleta con ruedas/i],
  ['polea harken 40', /polea.*harken.*40/i], ['roldana', /polea/i], ['mordaza', /mordaza/i], ['clamcleat', /clamcleat/i], ['bailer', /bailer/i], ['bailer sunfish', /bailer sunfish/i], ['achicador', /achicador|bailer/i], ['flotador', /flotador/i], ['funda ilca', /funda.*ilca/i], ['cover optimist', /funda.*optimist/i],
  ['orza ilca', /orza.*ilca/i], ['timon laser', /tim[oó]n/i], ['hembra timon', /hembra/i], ['mastil ilca', /m[aá]stil/i], ['botavara sunfish', /botavara sunfish/i], ['botabara', /botavara/i], ['escota', /escota|sheet/i], ['escota 7mm', /escota.*7mm/i], ['vectran', /vectran/i], ['dynema', /dyneema/i], ['driza sunfish', /sunfish/i],
  ['veleta', /veleta/i], ['beleta', /veleta/i], ['reloj', /reloj/i], ['silvato', /silbato/i], ['boya', /boya/i], ['llavero', /llavero/i], ['battens ilca 7', /battens ilca 7/i], ['numeros vela', /n[uú]meros/i], ['pico optimist', /pico/i], ['carrito laser', /carrito.*laser/i], ['gift card', /gift/i], ['bote rigido', /bote semi/i],
]
describe('buscador', () => {
  it.each(casos)('%s', (q, re) => {
    const r = buscar(cat, q)
    expect(r.productos.slice(0, 5).map(p => p.nombre).join(' | ')).toMatch(re)
  })
  it('avisa la corrección y no inventa resultados', () => {
    expect(buscar(cat, 'obtimist').correccion).toBe('optimist')
    expect(buscar(cat, 'optimist').correccion).toBeNull()
    expect(buscar(cat, 'xqzwkj').productos).toEqual([])
    expect(buscar(cat, '   ').productos).toEqual([])
  })
  it('distancia', () => { expect(distancia('ratchet', 'rathcet', 2)).toBe(1); expect(distancia('vela', 'polea', 1)).toBe(2) })
})
