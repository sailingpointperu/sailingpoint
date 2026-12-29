'use client'
import { Children, useEffect, useRef, useState } from 'react'
import { Der, Izq } from './iconos'
/** Fila que se desliza hacia el costado: con el dedo, con las flechas o con las barritas. */
export default function Fila({ children, nombre, clase = '' }: { children: React.ReactNode; nombre: string; clase?: string }) {
  const caja = useRef<HTMLDivElement>(null), n = Children.count(children), [e, setE] = useState({ pag: 0, total: 1, ini: true, fin: false })
  const medir = () => { const c = caja.current; if (!c?.clientWidth) return; const total = Math.max(1, Math.ceil((c.scrollWidth - 8) / c.clientWidth)), max = c.scrollWidth - c.clientWidth; setE({ total, pag: max < 5 ? 0 : Math.round(c.scrollLeft / max * (total - 1)), ini: c.scrollLeft < 5, fin: c.scrollLeft > max - 5 }) }
  useEffect(() => { medir(); const o = new ResizeObserver(medir); if (caja.current) o.observe(caja.current); return () => o.disconnect() }, [n])
  const mover = (d: number) => caja.current?.scrollBy({ left: d * caja.current.clientWidth * .92, behavior: 'smooth' })
  return <div className={'deslizable ' + clase} role="region" aria-label={nombre}>
    <div className="riel" ref={caja} onScroll={medir}>{children}</div>
    {!e.ini && <button className="flecha izq" aria-label={`${nombre}: anteriores`} onClick={() => mover(-1)}><Izq /></button>}{!e.fin && <button className="flecha der" aria-label={`${nombre}: siguientes`} onClick={() => mover(1)}><Der /></button>}
    {e.total > 1 && <div className="barritas" aria-hidden="true">{Array.from({ length: e.total }, (_, i) => <i key={i} className={i === e.pag ? 'aqui' : ''} onClick={() => { const c = caja.current!; c.scrollTo({ left: (c.scrollWidth - c.clientWidth) * i / (e.total - 1), behavior: 'smooth' }) }} />)}</div>}
  </div>
}
