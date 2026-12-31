'use client'
import Link from 'next/link'
import { useState } from 'react'
import { foto, usd, vuelve } from '@/lib/reglas'
import { agregarSiHay } from '@/lib/stock'
import type { Tarjeta as T } from '@/lib/tipos'

export default function Tarjeta({ p, prioridad = false }: { p: T; prioridad?: boolean }) {
  const [corto, setCorto] = useState(''), baja = p.antes && p.desde ? Math.round((1 - p.desde / p.antes) * 100) : 0
  return (
    <article className="tarjeta">
      <Link href={`/producto/${p.slug}`} className="tarjeta-foto" tabIndex={-1} aria-hidden="true">
        <img src={foto(p.imagen, true)} alt="" width="420" height="420" loading={prioridad ? 'eager' : 'lazy'} />
        {p.imagen2 && <img className="segunda" src={foto(p.imagen2, true)} alt="" loading="lazy" />}
        {baja > 0 && <span className="etiqueta baja">-{baja} %</span>}
        {p.segunda && <span className="etiqueta usada">2da mano</span>}
        {!p.hay && !p.cotizar && <span className="etiqueta agotado">Agotado</span>}
      </Link>
      <div className="tarjeta-texto">
        {p.marca && <span className="marca">{p.marca}</span>}
        <h3><Link href={`/producto/${p.slug}`}>{p.nombre}</Link></h3>
        <div className="tarjeta-pie">
          {p.cotizar || p.desde === null ? <span className="precio cotiza">Cotizar</span> : <span className="precio">{p.varios && <small>Desde </small>}{usd(p.desde)}{p.porMetro && <small> / m</small>}{p.antes && <s>{usd(p.antes)}</s>}</span>}
          {p.unica && p.hay && !p.cotizar && p.desde !== null && <button className="mas" aria-label={`Agregar ${p.nombre} al carrito`} onClick={async () => setCorto((await agregarSiHay({ id: p.unica!, slug: p.slug, nombre: p.nombre, detalle: '', imagen: p.imagen, precio: p.desde!, cantidad: 1, porMetro: p.porMetro })).error)}>+</button>}
        </div>{p.llega && <p className="vuelve">{vuelve(p.llega)}</p>}{corto && <p className="error corto" role="alert">{corto}</p>}
      </div>
    </article>
  )
}
export const Grilla = ({ lista, fila = false }: { lista: T[]; fila?: boolean }) => <div className={fila ? 'fila-productos' : 'grilla'}>{lista.map((p, i) => <Tarjeta key={p.id} p={p} prioridad={i < 4 && !fila} />)}</div>
