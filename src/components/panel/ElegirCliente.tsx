'use client'
import { useEffect, useRef, useState } from 'react'
import { buscarClientes, type Cliente } from '@/app/panel/acciones'
/** Trae a un cliente del CRM y llena los campos del formulario que están en la misma sección o que lo contienen. Lo que el CRM no tiene queda vacío, para no mezclar a dos personas. */
export default function ElegirCliente({ campos }: { campos: Record<string, 'nombre' | 'telefono' | 'correo' | 'documento'> }) {
  const caja = useRef<HTMLDivElement>(null), [q, setQ] = useState(''), [l, setL] = useState<Cliente[] | null>(null), [err, setErr] = useState(''), [puesto, setPuesto] = useState('')
  useEffect(() => { setErr(''); if (q.trim().length < 2) { setL(null); return } let vivo = true; const t = setTimeout(() => buscarClientes(q).then(r => { if (vivo) setL(r) }).catch(() => { if (vivo) { setL(null); setErr('No se pudo buscar. Prueba otra vez.') } }), 250); return () => { vivo = false; clearTimeout(t) } }, [q])
  const poner = (c: Cliente) => {
    const f = caja.current?.closest('form') ?? caja.current?.closest('section')?.querySelector('form'); if (!f) return
    for (const [k, de] of Object.entries(campos)) { const x = f.elements.namedItem(k); if (x instanceof HTMLInputElement) x.value = c[de] ?? '' }
    setPuesto(c.nombre); setQ(''); setL(null) }
  return <div className="elegir cliente" ref={caja}><input value={q} onChange={e => setQ(e.target.value)} placeholder="Traer del CRM: nombre, celular, correo o documento" aria-label="Traer cliente del CRM" autoComplete="off" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (l?.length === 1) poner(l[0]) } }} />{l && <div className="lista">{l.map(c => <button type="button" key={c.id} onClick={() => poner(c)}><span>{c.nombre}<small>{[c.telefono, c.correo, c.documento && `${c.tipo_doc ?? ''} ${c.documento}`.trim(), c.clases].filter(Boolean).join(' · ') || 'Sin más datos'}</small></span></button>)}{!l.length && <p>No está en el CRM. Escribe sus datos abajo.</p>}</div>}{err && <em className="error" role="alert">{err}</em>}{puesto && !q && <small role="status">Datos de {puesto}. Revísalos antes de guardar.</small>}</div>
}
