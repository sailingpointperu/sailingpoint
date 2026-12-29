'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import { foto, usd } from '@/lib/reglas'
import type { Tarjeta } from '@/lib/tipos'
import { Lupa } from './iconos'

type Res = { productos: Tarjeta[]; exacto: boolean; correccion: string | null; total: number; secciones: { nombre: string; ruta: string }[] }
export default function Buscador({ inicial = '' }: { inicial?: string }) {
  const [q, setQ] = useState(inicial), [res, setRes] = useState<Res | null>(null), [abierto, setAbierto] = useState(false), [sel, setSel] = useState(-1)
  const caja = useRef<HTMLFormElement>(null), router = useRouter(), id = useId()
  useEffect(() => {
    if (q.trim().length < 2) { setRes(null); return }
    const c = new AbortController()
    const t = setTimeout(() => fetch('/api/buscar?q=' + encodeURIComponent(q), { signal: c.signal }).then(r => r.ok ? r.json() : null).then(r => { setRes(r); setSel(-1) }).catch(() => {}), 160)
    return () => { clearTimeout(t); c.abort() }
  }, [q])
  useEffect(() => { const f = (e: PointerEvent) => { if (!caja.current?.contains(e.target as Node)) setAbierto(false) }; document.addEventListener('pointerdown', f); return () => document.removeEventListener('pointerdown', f) }, [])
  const ir = (r: string) => { setAbierto(false); (document.activeElement as HTMLElement)?.blur(); router.push(r) }
  return (
    <form ref={caja} className="buscador" role="search" onSubmit={e => { e.preventDefault(); if (sel >= 0 && res) ir('/producto/' + res.productos[sel].slug); else if (q.trim()) ir('/buscar?q=' + encodeURIComponent(q.trim())) }}>
      <Lupa />
      <input value={q} onChange={e => { setQ(e.target.value); setAbierto(true) }} onFocus={() => setAbierto(true)} placeholder="Buscar" aria-label="Buscar productos" role="combobox" aria-expanded={abierto && !!res} aria-controls={id} autoComplete="off" enterKeyHint="search"
        onKeyDown={e => { const n = res?.productos.length ?? 0; if (e.key === 'ArrowDown' && n) { e.preventDefault(); setSel((sel + 1) % n) } else if (e.key === 'ArrowUp' && n) { e.preventDefault(); setSel((sel - 1 + n) % n) } else if (e.key === 'Escape') setAbierto(false) }} />
      {abierto && res && (
        <div className="sugerencias" id={id}>
          {res.productos.length === 0 ? <p className="nota">No encontramos «{q}». <Link href="/productos" onClick={() => setAbierto(false)}>Ver todos los productos</Link></p> : <>
            {res.correccion ? <p className="nota">Quizá buscas <b>{res.correccion}</b></p> : !res.exacto && <p className="nota">No hay algo exacto. Esto se parece:</p>}
            {res.secciones.map(s => <Link key={s.ruta} className="seccion" href={s.ruta} onClick={() => setAbierto(false)}>Ver {s.nombre} →</Link>)}
            {res.productos.map((p, i) => <Link key={p.id} href={`/producto/${p.slug}`} className={'sugerido' + (i === sel ? ' activo' : '')} onClick={() => setAbierto(false)}>
              <img src={foto(p.imagen, true)} alt="" width="52" height="52" /><span>{p.nombre}{!p.hay && !p.cotizar && <small>Agotado</small>}</span><b>{p.cotizar || p.desde === null ? 'Cotizar' : usd(p.desde)}</b></Link>)}
            {res.total > res.productos.length && <button className="todos">Ver los {res.total} resultados</button>}
          </>}
        </div>)}
    </form>
  )
}
