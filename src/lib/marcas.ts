import { plano } from './busqueda'
import type { Producto } from './tipos'
/** Nombre para mostrar y logo de cada marca. Sin logo se muestra el nombre. */
const M: Record<string, [string, string?]> = { windesign: ['Windesign', 'windesign'], nob: ['NOB Multisports', 'nob'], optiparts: ['Optiparts', 'optiparts'], optimax: ['Optimax', 'optimax'], e6: ['Element 6', 'element-6'], 'v-elo': ['V.elo Sailing & Ropes', 'v-elo'], harken: ['Harken', 'harken'], zim: ['ZIM Sailing', 'zim-sailing'], ronstan: ['Ronstan', 'ronstan'], winner: ['Winner', 'winner'], 'olimpic-sails': ['Olimpic Sails', 'olimpic-sails'], 'magic-marine': ['Magic Marine', 'magic-marine'], 'one-sail': ['One Sails', 'one-sails'], racelite: ['RaceLite', 'racelite'], 'j-sail': ['J Sails', 'j-sails'], 'north-sails': ['North Sails', 'north-sails'], selden: ['Seldén', 'selden'], dsk: ['DSK', 'dsk'], 'optimum-time': ['Optimum Time', 'optimum-time'] }
export const slugMarca = (m: string) => plano(m).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export type Marca = { slug: string; nombre: string; logo: string | null; n: number }
/** Marcas con productos publicados, de la que tiene más a la que tiene menos; las que no tienen logo van al final. */
export function marcasDe(ps: Pick<Producto, 'marca'>[]): Marca[] {
  const c = new Map<string, Marca>(); for (const { marca } of ps) { const s = marca && slugMarca(marca); if (!s) continue; const x = c.get(s); if (x) x.n++; else c.set(s, { slug: s, nombre: M[s]?.[0] ?? marca, logo: M[s]?.[1] ? `/marcas/${M[s][1]}.webp` : null, n: 1 }) }
  return [...c.values()].sort((a, b) => Number(!!b.logo) - Number(!!a.logo) || b.n - a.n || a.nombre.localeCompare(b.nombre))
}
