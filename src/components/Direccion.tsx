'use client'
import { useEffect, useId, useRef, useState } from 'react'
import type { Direccion as D } from '@/lib/direcciones'
/** Campo de dirección con lista de calles reales. Siempre se puede escribir a mano: el mapa no conoce todas. */
export default function Direccion({ valor, distrito, otro, error, alCambiar, alElegir }: { valor: string; distrito: string; otro: string; error?: string; alCambiar: (v: string) => void; alElegir: (d: D) => void }) {
  const id = useId(), [l, setL] = useState<D[] | null>(null), [abierta, setAbierta] = useState(false), [i, setI] = useState(-1), [duda, setDuda] = useState(false), elegido = useRef(valor), escrito = useRef(false)
  useEffect(() => { if (!escrito.current || valor === elegido.current) return; if (valor.trim().length < 4) { setL(null); setDuda(false); return }
    const c = new AbortController(), t = setTimeout(() => fetch('/api/direcciones?' + new URLSearchParams({ q: valor, distrito, otro }), { signal: c.signal }).then(r => r.json()).then(r => { setL(r.lista); setI(-1); setDuda(Array.isArray(r.lista) && !r.lista.length) }).catch(() => {}), 350); return () => { clearTimeout(t); c.abort() } }, [valor, distrito, otro])
  const elegir = (d: D) => { elegido.current = d.texto; setAbierta(false); setL(null); setDuda(false); alElegir(d) }, ver = abierta && !!l?.length
  return <div className="campo direccion"><label htmlFor={id}><span>Dirección</span></label><input id={id} name="direccion" value={valor} autoComplete="off" placeholder="Calle y número" role="combobox" aria-expanded={ver} aria-controls={id + 'l'} aria-autocomplete="list" aria-activedescendant={ver && i >= 0 ? `${id}o${i}` : undefined} aria-invalid={!!error} aria-describedby={error ? 'e-direccion' : undefined}
    onChange={e => { escrito.current = true; elegido.current = ''; setAbierta(true); alCambiar(e.target.value) }} onFocus={() => setAbierta(true)} onBlur={() => setAbierta(false)}
    onKeyDown={e => { if (!ver) return; if (e.key === 'ArrowDown') { e.preventDefault(); setI((i + 1) % l!.length) } else if (e.key === 'ArrowUp') { e.preventDefault(); setI((i <= 0 ? l!.length : i) - 1) } else if (e.key === 'Enter' && i >= 0) { e.preventDefault(); elegir(l![i]) } else if (e.key === 'Escape') setAbierta(false) }} />
    {ver && <div className="sugerencias"><ul role="listbox" id={id + 'l'} aria-label="Direcciones">{l!.map((d, k) => <li key={k} id={`${id}o${k}`} role="option" aria-selected={k === i} onPointerDown={e => e.preventDefault()} onClick={() => elegir(d)}><b>{d.texto}</b><small>{d.distrito}</small></li>)}</ul><small className="fuente">Datos de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" onPointerDown={e => e.preventDefault()}>OpenStreetMap</a></small></div>}
    {error ? <em id="e-direccion" className="error">{error}</em> : duda && <small className="duda" role="status">No encontramos esa calle en el mapa. Revísala; si está bien, continúa.</small>}</div>
}
