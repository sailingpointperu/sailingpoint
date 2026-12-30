'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useCarrito } from '@/lib/carrito'
import { foto, unidad, usd } from '@/lib/reglas'
import type { Nodo } from '@/lib/categorias'
import type { Item } from '@/lib/tipos'
import Buscador from './Buscador'
import { Bolsa, Equis, Estrellas, Lupa, Persona } from './iconos'
import MenuMovil from './MenuMovil'

export default function Cabecera({ menu, barcos, marcas, promedio }: { menu: Nodo[]; barcos: { slug: string; nombre: string }[]; marcas: { slug: string; nombre: string }[]; promedio: string }) {
  const n = useCarrito().reduce((s, i) => s + i.cantidad, 0), ruta = usePathname(), [abierto, setAbierto] = useState<string | null>(null), [busca, setBusca] = useState(false), zona = useRef<HTMLDivElement>(null)
  useEffect(() => { setAbierto(null); setBusca(false) }, [ruta])
  useEffect(() => { if (busca) zona.current?.querySelector('input')?.focus() }, [busca])
  const todo: Nodo[] = [...menu, { nombre: 'Ofertas y 2da', href: '/ofertas', hijos: [] }], porBarco: Nodo = { nombre: '¿Qué deporte de mar practicas?', href: '/barco', hijos: barcos.map(b => ({ nombre: b.nombre, href: `/barco/${b.slug}`, hijos: [] })) }, porMarca: Nodo = { nombre: 'Búsqueda por marca', href: '/marca', hijos: marcas.map(m => ({ nombre: m.nombre, href: `/marca/${m.slug}`, hijos: [] })) }
  const lista = (l: Nodo[], fin: Nodo) => <ul>{l.map(h => <li key={h.href}><Link href={h.href}>{h.nombre}</Link></li>)}<li><Link href={fin.href} className="todo">Ver todo {fin.nombre}</Link></li></ul>
  const activo = (g: Nodo) => [g, ...g.hijos].some(x => ruta === x.href || ruta.startsWith(x.href + '/'))
  const grupo = (g: Nodo) => { const ancho = g.hijos.some(h => h.hijos.length); return (
    <li key={g.href} onMouseEnter={() => setAbierto(g.href)} onMouseLeave={() => setAbierto(null)} onFocus={() => setAbierto(g.href)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setAbierto(null) }} onKeyDown={e => { if (e.key === 'Escape') setAbierto(null) }}>
      <Link href={g.href} className={activo(g) ? 'activo' : ''}>{g.nombre}</Link>
      {g.hijos.length > 0 && abierto === g.href && <div className={'submenu' + (ancho ? ' ancho' : '')}>{ancho ? g.hijos.map(h => <div key={h.href}><Link href={h.href} className="tit">{h.nombre}</Link>{lista(h.hijos, h)}</div>) : lista(g.hijos, g)}</div>}
    </li>) }
  const resenas = <Link href="/resenas" className="ver-resenas"><Estrellas /><b>{promedio}/5</b><span>Ver reseñas</span></Link>
  return (
    <header className="cabecera">
      <div className="arriba contenedor">
        <MenuMovil grupos={[...todo, porBarco, porMarca]}
          pie={<>{resenas}<Link href="/cuenta">Mis pedidos</Link><Link href="/preguntas">Preguntas frecuentes</Link><Link href="/info/envios-y-pagos">Envíos y pagos</Link></>} />
        <div className={'zona-buscar' + (busca ? ' abierta' : '')} ref={zona}><Buscador /></div>
        <Link href="/" className="logo"><img src="/logo.webp" alt="Sailing Point, inicio" width="74" height="74" /></Link>
        <div className="acciones"><button className="icono solo-angosto" aria-label="Buscar" aria-expanded={busca} onClick={() => setBusca(!busca)}><Lupa t={23} /></button><Link href="/cuenta" aria-label="Mi cuenta y mis pedidos"><Persona /></Link><Link href="/carrito" aria-label={`Carrito, ${n} productos`}><Bolsa />{n > 0 && <span className="globo">{n}</span>}</Link></div>
      </div>
      <nav className="menu" aria-label="Categorías"><div className="contenedor">
        <ul>{todo.map(grupo)}</ul>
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
  return <div className="agregado-zona" role="status">{x && <div className="agregado"><img src={foto(x.imagen, true)} alt="" width="56" height="56" /><div><b>Agregado al carrito</b><p>{x.nombre}{x.detalle && ` · ${x.detalle}`}</p><span>{usd(unidad(x) * x.cantidad)}</span></div><button className="equis" aria-label="Cerrar" onClick={() => setX(null)}><Equis /></button><Link className="boton" href="/pagar" onClick={() => setX(null)}>Pagar</Link><Link className="boton claro" href="/carrito" onClick={() => setX(null)}>Ver carrito</Link></div>}</div>
}
