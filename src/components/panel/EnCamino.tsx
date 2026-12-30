'use client'
import { useRef, useState } from 'react'
import { plano } from '@/lib/busqueda'
export type Libre = { id: string; producto: string; variante: string; codigo: string; pedido: string; cantidad: number }
/** Busca entre lo que viene libre y lo escribe en «Productos» con el formato de la hoja. No reserva la unidad: eso se hace en «Importaciones en curso». */
export default function EnCamino({ libres }: { libres: Libre[] }) {
  const caja = useRef<HTMLDivElement>(null), [q, setQ] = useState(''), [puesto, setPuesto] = useState(''), ws = plano(q).split(/\s+/).filter(Boolean), l = q.trim().length < 2 ? null : libres.filter(u => ws.every(w => plano(`${u.producto} ${u.variante} ${u.codigo} ${u.pedido}`).includes(w))).slice(0, 12)
  const poner = (u: Libre) => { const x = caja.current?.closest('section')?.querySelector('form')?.elements.namedItem('productos'); if (!(x instanceof HTMLTextAreaElement)) return
    x.value = [x.value.trim(), `1 × ${u.producto}${u.variante ? ` – ${u.variante}` : ''}${u.codigo ? ` (${u.codigo})` : ''}`].filter(Boolean).join('\n'); setPuesto(`${u.producto} viene en ${u.pedido}. Resérvalo en la hoja «Importaciones en curso».`); setQ('') }
  return <div className="elegir" ref={caja}><input value={q} onChange={e => setQ(e.target.value)} placeholder="¿Ya viene en camino? Busca producto, talla o color" aria-label="Buscar en lo que viene en camino" autoComplete="off" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (l?.length === 1) poner(l[0]) } }} />{l && <div className="lista">{l.map(u => <button type="button" key={u.id} onClick={() => poner(u)}><span>{u.producto}<small>{[u.variante, u.codigo, u.pedido].filter(Boolean).join(' · ')}</small></span><b>{u.cantidad} libres</b></button>)}{!l.length && <p>No viene libre en las importaciones en curso.</p>}</div>}{puesto && !q && <small role="status">{puesto}</small>}</div>
}
