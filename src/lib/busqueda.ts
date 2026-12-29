import type { Catalogo, Producto } from './tipos'

export const plano = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f®™]/g, '')
const VACIAS = new Set('de del la el los las un una unos unas para con sin por en y o a mi tu que quiero busco necesito tienen hay me algo como cual the mm cm'.split(' '))
const raiz = (w: string) => w.length > 5 && w.endsWith('es') && !/[aeiou]es$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w
export const palabras = (s: string) => plano(s).replace(/(\d)(mm|cm|kg|m|l)\b/g, '$1 $2').split(/[^a-z0-9]+/).filter(w => w && !VACIAS.has(w)).map(raiz)

/** Distancia de edición con intercambio de letras vecinas; corta al pasar del máximo. */
export function distancia(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let ante: number[] = [], prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const act = [i]; let menor = i
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(prev[j] + 1, act[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, ante[j - 2] + 1)
      act.push(d); if (d < menor) menor = d
    }
    if (menor > max) return max + 1
    ante = prev; prev = act
  }
  return prev[b.length]
}

type Doc = { p: Producto; campos: [Set<string>, number][] }
type Indice = { docs: Doc[]; vocabulario: Map<string, number>; sinonimos: Map<string, string[]>; nombres: Map<string, string> }
const cache = new WeakMap<Catalogo, Indice>()

function indexar(cat: Catalogo): Indice {
  const hecho = cache.get(cat); if (hecho) return hecho
  const nom = new Map([...cat.categorias, ...cat.barcos].map(c => [c.slug, c.nombre]))
  const vocabulario = new Map<string, number>(), nombres = new Map<string, string>()
  const docs = cat.productos.map(p => {
    const campos: [string, number][] = [
      [p.nombre, 10], [p.marca ?? '', 7], [p.barcos.map(b => nom.get(b)).join(' '), 7], [nom.get(p.subcategoria ?? '') ?? '', 6], [nom.get(p.categoria) ?? '', 4],
      [p.opciones.flatMap(o => o.valores.map(v => v.nombre)).join(' '), 3], [p.segunda ? 'segunda mano usado' : '', 6], [p.descripcion, 1],
    ]
    return { p, campos: campos.map(([t, peso]) => {
      const set = new Set(palabras(t))
      if (peso > 1) for (const w of plano(t).split(/[^a-z0-9]+/)) if (w.length > 2) nombres.set(raiz(w), w)
      for (const w of set) if (peso > 1 && !/^\d+$/.test(w)) vocabulario.set(w, (vocabulario.get(w) ?? 0) + 1)
      return [set, peso] as [Set<string>, number]
    }) }
  })
  const sinonimos = new Map(Object.entries(cat.sinonimos).map(([a, b]) => [palabras(a)[0], palabras(b)]))
  const idx = { docs, vocabulario, sinonimos, nombres }
  cache.set(cat, idx); return idx
}

export type Resultado = { productos: Producto[]; exacto: boolean; correccion: string | null }

export function buscar(cat: Catalogo, texto: string, limite = 60): Resultado {
  const { docs, vocabulario, sinonimos, nombres } = indexar(cat)
  const pedidas = palabras(texto).slice(0, 8)
  if (!pedidas.length) return { productos: [], exacto: false, correccion: null }
  let corregida = false
  // Cada palabra se convierte en alternativas con un factor de confianza.
  const terminos = pedidas.map(w => {
    const alt = new Map<string, number>([[w, 1]])
    for (const s of sinonimos.get(w) ?? []) alt.set(s, 0.95)
    const max = /\d/.test(w) || w.length < 4 ? 0 : w.length < 7 ? 1 : 2
    let mostrar = w
    const conocida = vocabulario.has(w) || sinonimos.has(w) || [...vocabulario.keys()].some(v => w.length > 2 && v.startsWith(w))
    // Palabra mal escrita en un solo producto: sumar también la forma común.
    if (max && (vocabulario.get(w) ?? 9) <= 2) for (const [v, n] of vocabulario) if (n >= 5 && distancia(w, v, 1) === 1) alt.set(v, 0.98)
    if (!conocida && max) {
      const cerca = [...vocabulario.keys(), ...sinonimos.keys()].map(v => [v, distancia(w, v, max)] as const).filter(([, d]) => d <= max)
        .sort((a, b) => a[1] - b[1] || Number(b[0][0] === w[0]) - Number(a[0][0] === w[0]) || (vocabulario.get(b[0]) ?? 0) - (vocabulario.get(a[0]) ?? 0))
      const menor = cerca[0]?.[1]
      for (const [v, d] of cerca.filter(([, d]) => d === menor).slice(0, 3)) { alt.set(v, 0.8 - d * 0.1); for (const s of sinonimos.get(v) ?? []) alt.set(s, 0.75 - d * 0.1) }
      if (cerca.length) { corregida = true; mostrar = nombres.get(cerca[0][0]) ?? cerca[0][0] }
    }
    return { alt, mostrar }
  })
  const puntuados = docs.map(({ p, campos }) => {
    let total = 0, aciertos = 0
    for (const { alt } of terminos) {
      let mejor = 0
      for (const [w, f] of alt) for (const [set, peso] of campos) {
        if (set.has(w)) mejor = Math.max(mejor, peso * f)
        else if (w.length > 2 && peso > 1) for (const v of set) if (v.startsWith(w)) { mejor = Math.max(mejor, peso * f * 0.7); break }
      }
      if (mejor) { aciertos++; total += mejor }
    }
    // Un nombre corto que coincide es más probable que sea lo buscado; lo agotado baja un poco.
    if (total) total += 4 * aciertos / (campos[0][0].size + 1) + (p.variantes.some(v => v.hay) || p.cotizar ? 1.2 : 0)
    return { p, total, aciertos }
  }).filter(x => x.aciertos).sort((a, b) => b.aciertos - a.aciertos || b.total - a.total || b.p.orden - a.p.orden)
  const completos = puntuados.filter(x => x.aciertos === terminos.length)
  const lista = completos.length ? completos : puntuados
  return { productos: lista.slice(0, limite).map(x => x.p), exacto: completos.length > 0, correccion: corregida ? terminos.map(t => t.mostrar).join(' ') : null }
}

export function parecidos(cat: Catalogo, p: Producto, n = 8): Producto[] {
  const barco = (x: Producto) => x.barcos.some(b => p.barcos.includes(b))
  return cat.productos.filter(x => x.id !== p.id).map(x => ({ x, s: (x.subcategoria === p.subcategoria ? 5 : 0) + (barco(x) ? 3 : 0) + (x.categoria === p.categoria ? 2 : 0) + (x.marca && x.marca === p.marca ? 1 : 0) + (x.variantes.some(v => v.hay) ? 2 : 0) }))
    .filter(y => y.s >= 5).sort((a, b) => b.s - a.s || b.x.orden - a.x.orden).slice(0, n).map(y => y.x)
}
