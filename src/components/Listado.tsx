'use client'
import { useEffect, useMemo, useState } from 'react'
import type { Tarjeta as T } from '@/lib/tipos'
import Tarjeta from './Tarjeta'

type Clave = 'barco' | 'marca' | 'talla' | 'color'
const TITULO: Record<Clave, string> = { barco: 'Barco', marca: 'Marca', talla: 'Talla o medida', color: 'Color' }
const valores = (p: T, k: Clave) => k === 'barco' ? p.barcos : k === 'marca' ? (p.marca ? [p.marca] : []) : k === 'talla' ? p.tallas : p.colores
const ORDEN = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL']
export default function Listado({ lista, barcos, sinBarco = false, relevancia = false }: { lista: T[]; barcos: { slug: string; nombre: string }[]; sinBarco?: boolean; relevancia?: boolean }) {
  const [f, setF] = useState<Record<Clave, string[]>>({ barco: [], marca: [], talla: [], color: [] }), [stock, setStock] = useState(false), [homo, setHomo] = useState(''), [max, setMax] = useState(''), [orden, setOrden] = useState('rec'), [ver, setVer] = useState(24), [panel, setPanel] = useState(false), [listo, setListo] = useState(false)
  useEffect(() => { const q = new URLSearchParams(location.search); setF({ barco: q.getAll('barco'), marca: q.getAll('marca'), talla: q.getAll('talla'), color: q.getAll('color') }); setStock(q.has('stock')); setHomo(q.get('homo') ?? ''); setMax(q.get('max') ?? ''); setOrden(q.get('orden') ?? 'rec'); setListo(true) }, [])
  useEffect(() => { if (!listo) return
    const q = new URLSearchParams(location.search); for (const k of ['barco', 'marca', 'talla', 'color', 'stock', 'homo', 'max', 'orden']) q.delete(k)
    for (const [k, vs] of Object.entries(f)) for (const v of vs) q.append(k, v); if (stock) q.set('stock', '1'); if (homo) q.set('homo', homo); if (max) q.set('max', max); if (orden !== 'rec') q.set('orden', orden)
    history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '')); setVer(24) }, [f, stock, homo, max, orden, listo])
  const pasa = (p: T, salvo?: Clave) => (Object.keys(f) as Clave[]).every(k => k === salvo || !f[k].length || valores(p, k).some(v => f[k].includes(v))) && (!stock || p.hay) && (!homo || String(p.homologado) === homo) && (!max || (p.desde !== null && p.desde <= Number(max)))
  const res = useMemo(() => { const r = lista.filter(p => pasa(p)); const pr = (p: T) => p.desde ?? Infinity
    if (orden === 'menor') r.sort((a, b) => pr(a) - pr(b)); if (orden === 'mayor') r.sort((a, b) => (b.desde ?? -1) - (a.desde ?? -1)); if (orden === 'nuevo') r.sort((a, b) => b.creado.localeCompare(a.creado))
    if (orden === 'rec' && !relevancia) r.sort((a, b) => Number(b.hay || b.cotizar) - Number(a.hay || a.cotizar) || Number(a.segunda) - Number(b.segunda)); return r }, [lista, f, stock, homo, max, orden])
  const activos = Object.values(f).flat().length + Number(stock) + Number(!!homo) + Number(!!max)
  const limpiar = () => { setF({ barco: [], marca: [], talla: [], color: [] }); setStock(false); setHomo(''); setMax('') }
  const grupo = (k: Clave) => {
    const cuenta = new Map<string, number>(); for (const p of lista) if (pasa(p, k)) for (const v of new Set(valores(p, k))) cuenta.set(v, (cuenta.get(v) ?? 0) + 1); for (const v of f[k]) if (!cuenta.has(v)) cuenta.set(v, 0)
    if (cuenta.size < 2 && !f[k].length) return null
    const pos = (v: string) => { const i = ORDEN.indexOf(v.toUpperCase()); return i < 0 ? 99 : i }
    const op = [...cuenta].sort((a, b) => k === 'talla' ? pos(a[0]) - pos(b[0]) || a[0].localeCompare(b[0], 'es', { numeric: true }) : b[1] - a[1])
    return <details key={k} open={k !== 'color'}><summary>{TITULO[k]}</summary><div className="opciones-filtro">{op.map(([v, n]) => <label key={v}><input type="checkbox" checked={f[k].includes(v)} onChange={() => setF({ ...f, [k]: f[k].includes(v) ? f[k].filter(x => x !== v) : [...f[k], v] })} />{k === 'barco' ? barcos.find(b => b.slug === v)?.nombre ?? v : v}<span>{n}</span></label>)}</div></details>
  }
  return (
    <div className="listado">
      <aside className={panel ? 'filtros abierto' : 'filtros'} aria-label="Filtros">
        <div className="filtros-cab"><b>Filtros</b>{activos > 0 && <button className="enlace" onClick={limpiar}>Limpiar</button>}<button className="boton solo-movil" onClick={() => setPanel(false)}>Ver {res.length}</button></div>
        <label className="interruptor"><input type="checkbox" checked={stock} onChange={e => setStock(e.target.checked)} />Solo en stock</label>
        {!sinBarco && grupo('barco')}{grupo('talla')}{grupo('marca')}
        {lista.some(p => p.homologado !== null) && <details open><summary>Homologación</summary><div className="opciones-filtro">{[['', 'Todos'], ['true', 'Homologado'], ['false', 'No homologado']].map(([v, t]) => <label key={v}><input type="radio" name="homo" checked={homo === v} onChange={() => setHomo(v)} />{t}</label>)}</div></details>}
        <details open><summary>Precio máximo (US$)</summary><input type="number" min="0" inputMode="numeric" value={max} onChange={e => setMax(e.target.value)} placeholder="Sin límite" aria-label="Precio máximo en dólares" /></details>
        {grupo('color')}
      </aside>
      <div>
        <div className="barra-lista"><button className="boton claro solo-movil" onClick={() => setPanel(true)}>Filtrar{activos ? ` (${activos})` : ''}</button><span role="status">{res.length} {res.length === 1 ? 'producto' : 'productos'}</span>
          <label>Ordenar<select value={orden} onChange={e => setOrden(e.target.value)}><option value="rec">{relevancia ? 'Más parecidos' : 'Recomendados'}</option><option value="menor">Menor precio</option><option value="mayor">Mayor precio</option><option value="nuevo">Más nuevos</option></select></label></div>
        {res.length ? <div className="grilla">{res.slice(0, ver).map((p, i) => <Tarjeta key={p.id} p={p} prioridad={i < 4} />)}</div> : <div className="vacio"><p>Ningún producto cumple estos filtros.</p><button className="boton" onClick={limpiar}>Quitar filtros</button></div>}
        {res.length > ver && <button className="boton claro ver-mas" onClick={() => setVer(ver + 24)}>Ver más productos</button>}
      </div>
    </div>
  )
}
