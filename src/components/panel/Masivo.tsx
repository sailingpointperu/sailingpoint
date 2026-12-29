'use client'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { plano } from '@/lib/busqueda'
import type { Fila } from '@/lib/panel'
import { ejecutar } from './Accion'
type K = 'precio' | 'oferta' | 'stock'
const num = (t: string) => { const s = t.replace(/US\$|\$|\s/g, '').replace(/^(\d+),(\d{1,2})$/, '$1.$2').replace(/,(?=\d{3}(\D|$))/g, ''); return s === '' ? null : /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN }
/** Edita precios y stock en bloque. Nada se guarda hasta revisar la lista de cambios. */
export default function Masivo({ filas, soloStock = false }: { filas: Fila[]; soloStock?: boolean }) {
  const router = useRouter(), [q, setQ] = useState(''), [ed, setEd] = useState<Record<string, Partial<Record<K, string>>>>({}), [pega, setPega] = useState(''), [aviso, setAviso] = useState(''), [ver, setVer] = useState(60), [oc, setOc] = useState(false), [motivo, setMotivo] = useState('Ajuste de inventario')
  const cols: K[] = soloStock ? ['stock'] : ['precio', 'oferta', 'stock'], ws = plano(q).split(/\s+/).filter(Boolean)
  const lista = useMemo(() => filas.filter(f => ws.every(w => plano(f.nombre + ' ' + f.codigo).includes(w))), [filas, q])
  const pon = (id: string, k: K, v: string) => { setEd(e => ({ ...e, [id]: { ...e[id], [k]: v } })); setAviso('') }
  const cambios = filas.flatMap(f => { const e = ed[f.id]; if (!e) return []; return cols.flatMap(k => { if (e[k] === undefined) return []; const n = num(e[k]!); if (n === (f[k] ?? null)) return []; const p = k === 'precio' ? n : e.precio !== undefined ? num(e.precio) : f.precio, o = k === 'oferta' ? n : e.oferta !== undefined ? num(e.oferta) : f.oferta
    return [{ f, k, n, mal: Number.isNaN(n) || (k !== 'oferta' && n === null) || (k === 'stock' && !Number.isInteger(n)) || (k !== 'stock' && o !== null && p !== null && o >= p) }] }) })
  const leer = () => { const por = new Map<string, Fila[]>(); for (const f of filas) if (f.codigo) por.set(plano(f.codigo), [...(por.get(plano(f.codigo)) ?? []), f]); const no: string[] = [], dos: string[] = [], n = { ...ed }; let si = 0
    for (const l of pega.split('\n')) { if (!l.trim()) continue; const c = l.split(/\t|;/).map(x => x.trim()), fs = por.get(plano(c[0])); if (!fs) { no.push(c[0]); continue } if (fs.length > 1) { dos.push(c[0]); continue } const x: Partial<Record<K, string>> = { ...n[fs[0].id] }; cols.forEach((k, i) => { if (c[i + 1]) x[k] = c[i + 1] === '-' ? '' : c[i + 1] }); if (fs[0].kit) delete x.stock; n[fs[0].id] = x; si++ }
    setEd(n); setAviso(`${si} filas leídas.${no.length ? ` No encontrados: ${no.slice(0, 8).join(', ')}${no.length > 8 ? '…' : ''}.` : ''}${dos.length ? ` Código repetido, cámbialos a mano: ${dos.slice(0, 8).join(', ')}.` : ''}`) }
  const guardar = async () => { setOc(true); const m = new Map<string, Record<string, unknown>>(); for (const { f, k, n } of cambios) { const x = m.get(f.id) ?? { id: f.id, nombre: f.nombre }; if (k === 'stock') x.delta = n! - f.stock; else x[k] = n; m.set(f.id, x) }
    const r = await ejecutar({ fn: 'equipo_masivo', args: { p_cambios: [...m.values()], p_motivo: motivo } }); setOc(false); if (r.ok) { setEd({}); setPega(''); setAviso(`Guardado: ${r.dato} variantes.`); router.refresh() } else setAviso(r.error ?? '') }
  const T = { precio: 'Precio US$', oferta: 'Oferta US$', stock: 'Stock' }
  return <div className="masivo"><div className="filtro"><input value={q} onChange={e => { setQ(e.target.value); setVer(60) }} placeholder="Nombre o código" aria-label="Buscar" /><span>{lista.length} variantes</span></div>
    <details className="caja"><summary>Pegar desde Excel</summary><p>Columnas: código, {cols.map(k => T[k].toLowerCase()).join(', ')}. Deja vacío lo que no cambia. Un guion quita la oferta.</p><textarea rows={5} value={pega} onChange={e => setPega(e.target.value)} aria-label="Filas de Excel" /><button className="b" onClick={leer} disabled={!pega.trim()}>Leer filas</button></details>
    {aviso && <p role="status" className="aviso-azul">{aviso}</p>}
    {cambios.length > 0 && <section className="caja revisar"><h2>{cambios.length} cambios por guardar</h2><ul>{cambios.slice(0, 200).map(c => <li key={c.f.id + c.k} className={c.mal ? 'error' : ''}>{c.f.nombre}: {T[c.k].toLowerCase()} {c.f[c.k] ?? '—'} → <b>{c.mal ? 'valor no válido' : c.n ?? 'sin oferta'}</b></li>)}</ul>{cambios.some(c => c.k === 'stock') && <label className="campo"><span>Motivo del cambio de stock</span><input value={motivo} onChange={e => setMotivo(e.target.value)} /></label>}<button className="b azul" disabled={oc || cambios.some(c => c.mal)} onClick={guardar}>{oc ? 'Guardando…' : 'Guardar cambios'}</button> <button className="b" onClick={() => setEd({})}>Descartar</button></section>}
    <div className="tabla"><table><thead><tr><th>Producto</th><th>Código</th>{cols.map(k => <th key={k} className="n">{T[k]}</th>)}</tr></thead><tbody>{lista.slice(0, ver).map(f => <tr key={f.id}><td>{f.nombre}{!f.visible && <small>Oculto</small>}{f.kit && <small>Kit: el stock sale de sus componentes</small>}</td><td>{f.codigo}</td>{cols.map(k => <td key={k} className="n">{k === 'stock' && f.kit ? f.stock : <input inputMode="decimal" aria-label={`${T[k]} de ${f.nombre}`} value={ed[f.id]?.[k] ?? String(f[k] ?? '')} onChange={e => pon(f.id, k, e.target.value)} />}</td>)}</tr>)}</tbody></table></div>{lista.length > ver && <button className="b" onClick={() => setVer(ver + 100)}>Ver más</button>}</div>
}
