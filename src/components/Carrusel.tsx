'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { foto } from '@/lib/reglas'
import type { Banner } from '@/lib/tipos'
import { Der, Izq } from './iconos'

/** Letra clara: necesita un velo oscuro detrás para leerse sobre la foto. */
const claro = (c: string) => /^#[0-9a-f]{6}$/i.test(c) && [1, 3, 5].reduce((s, i) => s + parseInt(c.slice(i, i + 2), 16), 0) > 480
export default function Carrusel({ banners }: { banners: Banner[] }) {
  const [i, setI] = useState(0), [pausa, setPausa] = useState(false), x0 = useRef<number | null>(null), n = banners.length
  useEffect(() => {
    if (pausa || n < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => { if (!document.hidden) setI(v => (v + 1) % n) }, 5000); return () => clearInterval(t)
  }, [pausa, n, i])
  if (!n) return null
  const mover = (d: number) => setI(v => (v + d + n) % n)
  return (
    <section className="carrusel" aria-roledescription="carrusel" aria-label="Promociones" onMouseEnter={() => setPausa(true)} onMouseLeave={() => setPausa(false)} onFocus={() => setPausa(true)} onBlur={() => setPausa(false)}
      onTouchStart={e => { x0.current = e.touches[0].clientX }} onTouchEnd={e => { const d = e.changedTouches[0].clientX - (x0.current ?? 0); if (Math.abs(d) > 45) mover(d < 0 ? 1 : -1) }}>
      <div className="pista" style={{ transform: `translateX(-${i * 100}%)` }}>
        {banners.map((b, k) => <div key={b.id} className={`lamina ${b.posicion}${b.titulo && claro(b.color) ? ' sombra' : ''}`} inert={k !== i} style={{ color: b.color }}>
          <picture>{b.imagen_movil && <source media="(max-width:700px)" srcSet={foto(b.imagen_movil)} />}<img src={foto(b.imagen)} alt={b.titulo || b.boton} loading={k ? 'lazy' : 'eager'} fetchPriority={k ? 'auto' : 'high'} /></picture>
          <div className="lamina-texto">{b.titulo && b.subtitulo && <p>{b.subtitulo}</p>}{b.titulo && <h2>{b.titulo}</h2>}{!b.titulo && b.subtitulo && <p>{b.subtitulo}</p>}{b.boton && <Link href={b.enlace} className="boton blanco">{b.boton}</Link>}</div>
        </div>)}
      </div>
      {n > 1 && <><button className="flecha izq" aria-label="Anterior" onClick={() => mover(-1)}><Izq /></button><button className="flecha der" aria-label="Siguiente" onClick={() => mover(1)}><Der /></button>
        <div className="puntos">{banners.map((b, k) => <button key={b.id} aria-label={`Promoción ${k + 1}`} aria-current={k === i} onClick={() => setI(k)} />)}</div></>}
    </section>
  )
}
