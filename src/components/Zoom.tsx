'use client'
import { useRef, useState } from 'react'
import { foto } from '@/lib/reglas'
import { Der, Equis, Izq, Lupa } from './iconos'
/** Foto principal con lupa: al hacer clic se abre a pantalla completa y otro clic la acerca. */
export default function Zoom({ img, fotos, nombre, elegir }: { img: string | null; fotos: string[]; nombre: string; elegir: (f: string) => void }) {
  const d = useRef<HTMLDialogElement>(null), [cerca, setCerca] = useState(false), [o, setO] = useState({ x: 50, y: 50 }), ini = useRef<{ x: number; y: number; ox: number; oy: number; movio: boolean } | null>(null)
  const pos = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 100, y: (e.clientY - r.top) / r.height * 100 } }, tope = (n: number) => Math.max(0, Math.min(100, n))
  const pasar = (n: number) => { const i = fotos.indexOf(img ?? ''); setCerca(false); elegir(fotos[(i + n + fotos.length) % fotos.length]) }
  return <><button type="button" className="grande" aria-label={`Ampliar foto de ${nombre}`} onClick={() => { setCerca(false); d.current?.showModal() }}><img src={foto(img)} alt={nombre} width="1000" height="1000" fetchPriority="high" /><span className="lupa"><Lupa t={22} /></span></button>
    <dialog ref={d} className="visor" aria-label={`Fotos de ${nombre}`} onKeyDown={e => { if (fotos.length > 1 && e.key === 'ArrowRight') pasar(1); if (fotos.length > 1 && e.key === 'ArrowLeft') pasar(-1) }}>
      <div className={'visor-lienzo' + (cerca ? ' cerca' : '')}
        onPointerDown={e => { ini.current = { x: e.clientX, y: e.clientY, ox: o.x, oy: o.y, movio: false }; e.currentTarget.setPointerCapture(e.pointerId) }}
        onPointerMove={e => { const s = ini.current; if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) s.movio = true; if (!cerca) return; if (e.pointerType === 'mouse') { if (!s) setO(pos(e)) } else if (s) { const r = e.currentTarget.getBoundingClientRect(); setO({ x: tope(s.ox - (e.clientX - s.x) / r.width * 70), y: tope(s.oy - (e.clientY - s.y) / r.height * 70) }) } }}
        onPointerUp={e => { const s = ini.current; ini.current = null; if (!s) return; if (s.movio) { const dx = e.clientX - s.x; if (!cerca && fotos.length > 1 && Math.abs(dx) > 60) pasar(dx < 0 ? 1 : -1); return } setO(pos(e)); setCerca(!cerca) }} onPointerCancel={() => { ini.current = null }}>
        <img src={foto(img)} alt={nombre} draggable={false} style={{ transformOrigin: `${o.x}% ${o.y}%`, transform: cerca ? 'scale(2.6)' : undefined }} /></div>
      <button type="button" className="icono cerrar" aria-label="Cerrar" onClick={() => d.current?.close()}><Equis t={24} /></button>
      {fotos.length > 1 && !cerca && <><button type="button" className="flecha izq" aria-label="Foto anterior" onClick={() => pasar(-1)}><Izq /></button><button type="button" className="flecha der" aria-label="Foto siguiente" onClick={() => pasar(1)}><Der /></button></>}
      <small>{cerca ? 'Mueve la foto para ver los detalles' : 'Toca la foto para acercar'}</small>
    </dialog></>
}
