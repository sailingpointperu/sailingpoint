'use client'
import { useEffect, useState } from 'react'
import { buscarVariantes, type Opcion } from '@/app/panel/acciones'
import { foto, usd } from '@/lib/reglas'
/** Busca por nombre o código y devuelve la variante elegida. */
export default function Elegir({ alElegir, etiqueta = 'Agregar producto: nombre o código' }: { alElegir: (o: Opcion) => void; etiqueta?: string }) {
  const [q, setQ] = useState(''), [l, setL] = useState<Opcion[] | null>(null)
  useEffect(() => { if (q.trim().length < 2) { setL(null); return } let vivo = true; const t = setTimeout(() => buscarVariantes(q).then(r => { if (vivo) setL(r) }).catch(() => {}), 250); return () => { vivo = false; clearTimeout(t) } }, [q])
  return <div className="elegir"><input value={q} onChange={e => setQ(e.target.value)} placeholder={etiqueta} aria-label={etiqueta} autoComplete="off" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (l?.[0]) { alElegir(l[0]); setQ('') } } }} />{l && <div className="lista">{l.map(o => <button type="button" key={o.id} onClick={() => { alElegir(o); setQ('') }}><img src={foto(o.imagen, true)} alt="" width="36" height="36" /><span>{o.nombre}<small>{o.codigo || 'Sin código'} · Stock {o.stock}</small></span><b>{o.precio === null ? 'Cotizar' : usd(o.precio)}</b></button>)}{!l.length && <p>Sin resultados.</p>}</div>}</div>
}
