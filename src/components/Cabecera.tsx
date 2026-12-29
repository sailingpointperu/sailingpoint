'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useCarrito } from '@/lib/carrito'
import { foto, usd } from '@/lib/reglas'
import type { Item } from '@/lib/tipos'
import Buscador from './Buscador'
import { Bolsa, Equis, Estrellas, Persona } from './iconos'

export type Menu = { slug: string; nombre: string; hijos: { slug: string; nombre: string }[] }[]
export default function Cabecera({ menu, barcos, promedio }: { menu: Menu; barcos: { slug: string; nombre: string }[]; promedio: string }) {
  const n = useCarrito().reduce((s, i) => s + i.cantidad, 0), ruta = usePathname(), [abierto, setAbierto] = useState<string | null>(null)
  useEffect(() => setAbierto(null), [ruta])
  const grupo = (id: string, nombre: string, href: string, hijos: { href: string; nombre: string }[]) => (
    <li key={id} onMouseEnter={() => setAbierto(id)} onMouseLeave={() => setAbierto(null)} onFocus={() => setAbierto(id)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setAbierto(null) }} onKeyDown={e => { if (e.key === 'Escape') setAbierto(null) }}>
      <Link href={href} className={ruta.startsWith(href) ? 'activo' : ''}>{nombre}</Link>
      {hijos.length > 0 && abierto === id && <div className="submenu"><ul>{hijos.map(h => <li key={h.href}><Link href={h.href}>{h.nombre}</Link></li>)}<li><Link href={href} className="todo">Ver todo {nombre}</Link></li></ul></div>}
    </li>)
  const resenas = <Link href="/resenas" className="ver-resenas"><Estrellas /><b>{promedio}/5</b><span>Ver reseñas</span></Link>
  return (
    <header className="cabecera">
      <div className="arriba contenedor">
        <Buscador />
        <Link href="/" className="logo"><img src="/logo.webp" alt="Sailing Point, inicio" width="74" height="74" /></Link>
        <div className="acciones"><Link href="/cuenta" aria-label="Mi cuenta y mis pedidos"><Persona /></Link><Link href="/carrito" aria-label={`Carrito, ${n} productos`}><Bolsa />{n > 0 && <span className="globo">{n}</span>}</Link></div>
      </div>
      <nav className="menu" aria-label="Categorías"><div className="contenedor">
        <ul>{menu.map(c => grupo(c.slug, c.nombre, `/categoria/${c.slug}`, c.hijos.map(h => ({ href: `/categoria/${c.slug}/${h.slug}`, nombre: h.nombre }))))}
          {grupo('barco', 'Por barco', '/barco', barcos.map(b => ({ href: `/barco/${b.slug}`, nombre: b.nombre })))}
          <li><Link href="/ofertas" className={ruta === '/ofertas' ? 'activo' : ''}>Ofertas</Link></li></ul>
        {resenas}
      </div></nav>
      <div className="resenas-movil">{resenas}</div>
      <Agregado />
    </header>
  )
}
function Agregado() {
  const [x, setX] = useState<Item | null>(null)
  useEffect(() => { let t: ReturnType<typeof setTimeout>; const f = (e: Event) => { setX((e as CustomEvent<Item>).detail); clearTimeout(t); t = setTimeout(() => setX(null), 5000) }; window.addEventListener('sp:agregado', f); return () => { window.removeEventListener('sp:agregado', f); clearTimeout(t) } }, [])
  return <div className="agregado-zona" role="status">{x && <div className="agregado"><img src={foto(x.imagen, true)} alt="" width="56" height="56" /><div><b>Agregado al carrito</b><p>{x.nombre}{x.detalle && ` · ${x.detalle}`}</p><span>{usd(x.precio * x.cantidad)}</span></div><button className="equis" aria-label="Cerrar" onClick={() => setX(null)}><Equis /></button><Link className="boton" href="/pagar" onClick={() => setX(null)}>Pagar</Link><Link className="boton claro" href="/carrito" onClick={() => setX(null)}>Ver carrito</Link></div>}</div>
}
