/** Direcciones reales mientras el cliente escribe. Fuente: OpenStreetMap, por el buscador Photon. Para cambiar de proveedor basta con reemplazar `buscarDirecciones`. */
export type Direccion = { texto: string; distrito: string; zona: string | null }
const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
const ABREV: [RegExp, string][] = [[/^(av|avda)\b\.?/i, 'Avenida'], [/^(jr|jiron)\b\.?/i, 'Jirón'], [/^(ca|cl)\b\.?/i, 'Calle'], [/^(psje|pje|psj)\b\.?/i, 'Pasaje'], [/^(urb)\b\.?/i, 'Urbanización']]
/** Separa calle, número y lo que sigue (dpto., piso…), porque el mapa casi nunca tiene el número. */
export function partir(q: string) {
  const m = q.match(/^(.*?)[\s,]*\b((?:dpto|depto|dep|departamento|int|interior|piso|of|oficina|mz|manzana|lt|lote|torre|block)\b.*)$/i), resto = (m?.[2] ?? '').trim(); let calle = (m?.[1] ?? q).trim(); for (const [a, b] of ABREV) calle = calle.replace(a, b)
  const n = calle.match(/^(.*\D.*?)[\s,]+(?:n[°ºro.]*\s*)?(\d{1,5}[a-z]?)$/i); return n ? { calle: n[1].trim(), numero: n[2], resto } : { calle, numero: '', resto }
}
export function ordenar(features: any[], q: string, elegido: string, zonas: string[]): Direccion[] {
  const { calle: pedida, numero, resto } = partir(q), palabras = plano(pedida).split(' ').filter(w => w.length > 2), zp = new Map(zonas.map(z => [plano(z), z])), vistos = new Set<string>(), l: (Direccion & { p: number })[] = []
  zp.set('lima', 'Cercado de Lima')
  for (const f of features) { const x = f?.properties; if (x?.countrycode !== 'PE') continue
    const calle = x.osm_key === 'highway' ? x.name : x.street, distrito = String(x.city ?? x.district ?? x.county ?? ''); if (!calle || !distrito) continue
    // El número que escribió la persona manda: el mapa solo confirma la calle. Un nombre como «Calle 7» no lleva número repetido.
    const num = numero && !plano(calle).split(' ').includes(numero.toLowerCase()) ? numero : '', texto = [calle, num].filter(Boolean).join(' ') + (resto ? `, ${resto}` : ''), k = plano(`${calle}|${distrito}`); if (vistos.has(k)) continue; vistos.add(k)
    const zona = zp.get(plano(distrito)) ?? null; l.push({ texto, distrito, zona, p: (zona && zona === elegido ? 0 : zona ? 10 : 20) - palabras.filter(w => plano(calle).split(' ').some(c => c.startsWith(w))).length }) }
  return l.sort((a, b) => a.p - b.p).slice(0, 6).map(({ p, ...d }) => d)
}
export async function buscarDirecciones(q: string, elegido: string, otro: string, zonas: string[]): Promise<Direccion[] | null> {
  const { calle } = partir(q), lima = zonas.includes(elegido), u = new URL('https://photon.komoot.io/api/'); if (plano(calle).length < 3) return []
  u.searchParams.set('q', [calle, lima ? elegido : otro || 'Perú'].join(', ')); u.searchParams.set('limit', '15'); u.searchParams.append('layer', 'street'); u.searchParams.append('layer', 'house')
  u.searchParams.set('bbox', lima ? '-77.2,-12.52,-76.62,-11.57' : '-81.4,-18.4,-68.6,0')
  try { const r = await fetch(u, { signal: AbortSignal.timeout(3500), next: { revalidate: 86_400 } }); if (!r.ok) return null; const j = await r.json(); return Array.isArray(j?.features) ? ordenar(j.features, q, elegido, zonas) : null } catch { return null }
}
