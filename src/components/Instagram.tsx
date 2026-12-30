'use client'
import { useEffect, useRef } from 'react'
import Fila from './Fila'
type Post = { id: number; titulo: string; enlace: string; imagen: string; video: string | null }
/** El video se carga y corre sin sonido solo mientras se ve, y respeta a quien pidió menos movimiento. */
function Video({ src, poster }: { src: string; poster: string }) {
  const v = useRef<HTMLVideoElement>(null)
  useEffect(() => { const x = v.current; if (!x || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) x.play().catch(() => {}); else x.pause() }, { threshold: .4 }); o.observe(x); return () => o.disconnect() }, [])
  return <video ref={v} src={src} poster={poster} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} />
}
export default function Instagram({ posts, perfil }: { posts: Post[]; perfil: string }) {
  return <section className="portada portada-ig"><div className="titulo"><h2>En el agua con @sailingpoint_</h2><a href={perfil} target="_blank" rel="noreferrer">Seguir en Instagram</a></div>
    <Fila nombre="Instagram">{posts.map(p => <a key={p.id} className="post" href={p.enlace} target="_blank" rel="noreferrer">{p.video ? <Video src={p.video} poster={p.imagen} /> : <img src={p.imagen} alt="" loading="lazy" />}{p.enlace.includes('/reel/') && <i aria-hidden="true">▶</i>}<span>{p.titulo}</span></a>)}</Fila></section>
}
