'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Barras, Der, Equis, Izq } from './iconos'
export type Grupo = { nombre: string; href: string; hijos: { nombre: string; href: string }[] }
/** Menú de celular a pantalla completa: cada categoría se desliza a sus subcategorías. */
export default function MenuMovil({ grupos, pie }: { grupos: Grupo[]; pie: React.ReactNode }) {
  const caja = useRef<HTMLDialogElement>(null), volver = useRef<HTMLButtonElement>(null), origen = useRef<HTMLButtonElement | null>(null), ruta = usePathname()
  const [grupo, setGrupo] = useState<Grupo | null>(null), [dentro, setDentro] = useState(false)
  const cerrar = () => caja.current?.close()
  useEffect(cerrar, [ruta])
  useEffect(() => { if (dentro) volver.current?.focus({ preventScroll: true }) }, [dentro])
  const salir = () => { setDentro(false); origen.current?.focus({ preventScroll: true }) }
  return <>
    <button className="icono solo-angosto" aria-label="Abrir menú" aria-haspopup="dialog" onClick={() => { setDentro(false); caja.current?.showModal(); document.documentElement.classList.add('sin-scroll') }}><Barras /></button>
    <dialog ref={caja} className="menu-movil" aria-label="Menú" onClose={() => document.documentElement.classList.remove('sin-scroll')} onCancel={e => { if (dentro) { e.preventDefault(); salir() } }}
      onClick={e => { if ((e.target as HTMLElement).closest('a')) cerrar() }}>
      <div className="menu-movil-cab"><img src="/logo.webp" alt="" width="46" height="46" /><button className="icono" aria-label="Cerrar menú" onClick={cerrar}><Equis t={26} /></button></div>
      <div className={'paneles' + (dentro ? ' dentro' : '')}>
        <nav aria-label="Categorías" inert={dentro}><ul>{grupos.map(g => <li key={g.href}>{g.hijos.length ? <button onClick={e => { origen.current = e.currentTarget; setGrupo(g); setDentro(true) }}>{g.nombre}<Der /></button> : <Link href={g.href}>{g.nombre}</Link>}</li>)}</ul><div className="menu-movil-pie">{pie}</div></nav>
        <nav aria-label={grupo?.nombre ?? 'Subcategorías'} inert={!dentro}>{grupo && <><button ref={volver} className="volver" onClick={salir}><Izq />{grupo.nombre}</button><ul><li><Link href={grupo.href}><b>Ver todo</b></Link></li>{grupo.hijos.map(h => <li key={h.href}><Link href={h.href}>{h.nombre}</Link></li>)}</ul></>}</nav>
      </div>
    </dialog>
  </>
}
