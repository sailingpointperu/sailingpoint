'use client'
import { Children, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Der, Izq, Pausa, Seguir } from './iconos'
const alPintar = typeof window === 'undefined' ? useEffect : useLayoutEffect
/** Fila sin fin: al llegar al último sigue el primero. Se repite el contenido a ambos lados y se vuelve al centro sin que se note.
 *  Con `sola` avanza en cámara lenta y se detiene al apuntar, tocar o enfocar, o con su botón de pausa. */
export default function Fila({ children, nombre, clase = '', sola = false }: { children: React.ReactNode; nombre: string; clase?: string; sola?: boolean }) {
  const caja = useRef<HTMLDivElement>(null), raiz = useRef<HTMLDivElement>(null), quieto = useRef<ReturnType<typeof setTimeout>>(undefined), n = Children.count(children)
  const [e, setE] = useState({ pag: 0, total: 1 }), [gira, setGira] = useState(false), [pausa, setPausa] = useState(false)
  /** Ancho de una vuelta completa, con su separación. */
  const vuelta = () => { const [a, b] = caja.current?.querySelectorAll<HTMLElement>('.vuelta > :first-child') ?? []; return a && b ? b.offsetLeft - a.offsetLeft : 0 }
  const medir = () => { const c = caja.current; if (!c?.clientWidth) return; const v = vuelta(), ancho = v || c.scrollWidth
    if (v ? v < c.clientWidth : c.scrollWidth > c.clientWidth + 8) return setGira(!v)
    const total = Math.max(1, Math.ceil((ancho - 8) / c.clientWidth)), pag = Math.round((c.scrollLeft % ancho) / ancho * total) % total; setE(x => x.pag === pag && x.total === total ? x : { total, pag }) }
  const centrar = () => { const c = caja.current, v = vuelta(); if (!c || !v) return; if (c.scrollLeft < v * .5) c.scrollLeft += v; else if (c.scrollLeft >= v * 1.5) c.scrollLeft -= v }
  const alMover = () => { const c = caja.current; if (!c) return; medir(); if (gira && (c.scrollLeft < 2 || c.scrollLeft > c.scrollWidth - c.clientWidth - 2)) centrar(); clearTimeout(quieto.current); quieto.current = setTimeout(centrar, 140) }
  useEffect(() => { medir(); const o = new ResizeObserver(medir); if (caja.current) o.observe(caja.current); return () => { o.disconnect(); clearTimeout(quieto.current) } }, [n, gira])
  alPintar(() => { const c = caja.current; if (!gira || !c) return; const v = vuelta(); c.scrollLeft = v + c.scrollLeft % v; c.querySelectorAll<HTMLElement>('.vuelta[aria-hidden] :is(a,button)').forEach(x => { x.tabIndex = -1 }) }, [gira, n])
  useEffect(() => {
    const c = caja.current, r = raiz.current; if (!sola || !gira || pausa || !c || !r || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let id = 0, antes = 0, pos: number | null = null, v = 0, encima = r.matches(':hover'), foco = r.contains(document.activeElement), visible = false, espera = 0; const fin = new AbortController(), op = { signal: fin.signal, passive: true }
    const oye = (t: string, f: (ev: any) => void) => r.addEventListener(t, f, op), tocar = () => { espera = performance.now() + 3500 }
    oye('pointerenter', ev => { if (ev.pointerType === 'mouse') encima = true }); oye('pointerleave', () => { encima = false }); oye('focusin', () => { foco = true }); oye('focusout', () => { foco = false }); for (const t of ['touchstart', 'touchmove', 'touchend', 'wheel']) oye(t, tocar)
    const o = new IntersectionObserver(([x]) => { visible = x.isIntersecting }); o.observe(r)
    const paso = (t: number) => { const dt = Math.min(60, t - antes); antes = t
      if (encima || foco || !visible || t < espera) pos = null
      else { if (pos === null) { pos = c.scrollLeft; v = vuelta() } pos += dt * .032; if (v && pos >= v * 1.5) pos -= v; c.scrollLeft = pos }
      id = requestAnimationFrame(paso) }
    id = requestAnimationFrame(paso); return () => { cancelAnimationFrame(id); fin.abort(); o.disconnect() }
  }, [sola, gira, pausa, n])
  const mover = (d: number) => caja.current?.scrollBy({ left: d * caja.current.clientWidth * .92, behavior: 'smooth' })
  return <div className={`deslizable ${clase}${sola ? ' sola' : ''}`} role="region" aria-label={nombre} ref={raiz}>
    <div className="riel" ref={caja} onScroll={alMover}>{(gira ? [0, 1, 2] : [1]).map(k => <div key={k} className="vuelta" aria-hidden={k !== 1 || undefined}>{children}</div>)}</div>
    {gira && <><button className="flecha izq" aria-label={`${nombre}: anteriores`} onClick={() => mover(-1)}><Izq /></button><button className="flecha der" aria-label={`${nombre}: siguientes`} onClick={() => mover(1)}><Der /></button></>}
    {gira && sola && <button className="pausa" onClick={() => setPausa(!pausa)} aria-label={pausa ? `Mover ${nombre}` : `Detener ${nombre}`}>{pausa ? <Seguir /> : <Pausa />}</button>}
    {!sola && e.total > 1 && <div className="barritas" aria-hidden="true">{Array.from({ length: e.total }, (_, i) => <i key={i} className={i === e.pag ? 'aqui' : ''} onClick={() => { const v = vuelta(); caja.current!.scrollTo({ left: v + v * i / e.total, behavior: 'smooth' }) }} />)}</div>}
  </div>
}
