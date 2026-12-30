'use client'
import { useEffect, useRef } from 'react'
import type { Post } from '@/lib/instagram'
import Fila from './Fila'
import { LogoInstagram } from './iconos'
/** Corre un solo video a la vez, sin sonido: el primero que se ve o, si apoyas el mouse en otra publicación, esa. Respeta a quien pidió menos movimiento. */
export default function Instagram({ posts, perfil }: { posts: Post[]; perfil: string }) {
  const raiz = useRef<HTMLElement>(null)
  useEffect(() => {
    const r = raiz.current, riel = r?.querySelector('.riel'); if (!r || !riel || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let mano: Element | null = null, cerca = false, t: ReturnType<typeof setTimeout>, actual: Element | null = null; const fin = new AbortController(), op = { signal: fin.signal }
    const correr = (p: Element | null) => { if (p === actual) return; actual = p; r.querySelectorAll('.post').forEach(x => { x.classList.toggle('corre', x === p); const v = x.querySelector('video'); if (x === p) v?.play().catch(() => {}); else v?.pause() }) }
    const elegir = () => { if (!cerca) return correr(null); if (mano) return correr(mano); const b = riel.getBoundingClientRect(); correr([...r.querySelectorAll('.post')].find(x => { const q = x.getBoundingClientRect(); return x.querySelector('video') && q.left >= b.left - 24 && q.right <= b.right + 24 }) ?? null) }
    const apuntar = (x: EventTarget | null) => { const p = x instanceof Element ? x.closest('.post') : null; if (p && p !== mano) { mano = p; elegir() } }, soltar = () => { mano = null; elegir() }
    r.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') apuntar(e.target) }, op); r.addEventListener('focusin', e => apuntar(e.target), op); riel.addEventListener('pointerleave', soltar, op); r.addEventListener('focusout', soltar, op)
    riel.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(elegir, 200) }, op)
    const o = new IntersectionObserver(([e]) => { cerca = e.isIntersecting; elegir() }, { threshold: .3 }); o.observe(r); return () => { fin.abort(); o.disconnect(); clearTimeout(t) }
  }, [])
  return <section className="portada portada-ig" ref={raiz}><div className="titulo"><h2>En el agua con <a className="cuenta-ig" href={perfil} target="_blank" rel="noreferrer"><LogoInstagram />@sailingpoint_</a></h2><a className="seguir" href={perfil} target="_blank" rel="noreferrer">Seguir en Instagram</a></div>
    <Fila nombre="Instagram">{posts.map(p => <a key={p.id} className="post" href={p.enlace} target="_blank" rel="noreferrer">{p.video ? <video src={p.video} poster={p.imagen} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} /> : <img src={p.imagen} alt="" loading="lazy" />}{p.enlace.includes('/reel/') && <i aria-hidden="true">▶</i>}<span>{p.titulo}</span></a>)}</Fila></section>
}
