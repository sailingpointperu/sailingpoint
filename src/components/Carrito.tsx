'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { revisarCarrito } from '@/lib/acciones'
import { cambiar, useCarrito } from '@/lib/carrito'
import { foto, sinStock, soles, unidad, usd } from '@/lib/reglas'
import { sumarUno } from '@/lib/stock'
export default function Carrito({ tc }: { tc: number }) {
  const items = useCarrito(), [rev, setRev] = useState<Record<string, { alcanza: boolean; maximo: number | null }>>({}), [tope, setTope] = useState({ id: '', t: '' })
  useEffect(() => { if (!items.length) return; let vivo = true; const t = setTimeout(() => revisarCarrito(items.map(({ id, cantidad }) => ({ id, cantidad }))).then(r => { if (vivo) setRev(Object.fromEntries(r.map(x => [x.id, x]))) }).catch(() => {}), 300); return () => { vivo = false; clearTimeout(t) } }, [items])
  if (!items.length) return <div className="vacio"><p>Tu carrito está vacío.</p><Link className="boton" href="/productos">Ver productos</Link></div>
  const sub = items.reduce((s, i) => s + unidad(i) * i.cantidad, 0), mal = items.some(i => rev[i.id] && !rev[i.id].alcanza)
  return <div className="dos-columnas"><ul className="lineas">{items.map(i => { const r = rev[i.id]; return <li key={i.id}><img src={foto(i.imagen, true)} alt="" width="84" height="84" /><div><Link href={`/producto/${i.slug}`}><b>{i.nombre}</b></Link>{i.detalle && <span>{i.detalle}</span>}<span>{usd(unidad(i))}{i.porMetro && ' por metro'}{unidad(i) < i.precio && <> <s>{usd(i.precio)}</s></>}</span>
    {r && !r.alcanza && <span className="error">{sinStock(r.maximo, 0, i.porMetro)} {!!r.maximo && <button className="enlace" onClick={() => cambiar(i.id, r.maximo!)}>Ajustar</button>}</span>}{tope.id === i.id && tope.t && !(r && !r.alcanza) && <span className="error" role="alert">{tope.t}</span>}
    <div className="cantidad"><button aria-label={`Quitar uno de ${i.nombre}`} onClick={() => { setTope({ id: '', t: '' }); cambiar(i.id, i.cantidad - 1) }}>−</button><span aria-live="polite">{i.cantidad}{i.porMetro && ' m'}</span><button aria-label={`Sumar uno de ${i.nombre}`} onClick={async () => setTope({ id: i.id, t: (await sumarUno(i)).error })}>+</button><button className="enlace" onClick={() => cambiar(i.id, 0)}>Quitar</button></div></div><strong>{usd(unidad(i) * i.cantidad)}</strong></li> })}</ul>
    <aside className="resumen"><dl><dt>Subtotal</dt><dd>{usd(sub)}</dd></dl><p className="nota">{soles(sub, tc)} referencial. El envío se calcula al pagar.</p><Link className="boton ancho" href="/pagar" aria-disabled={mal} onClick={e => { if (mal) e.preventDefault() }}>Ir a pagar</Link><Link className="enlace centro" href="/productos">Seguir comprando</Link></aside></div>
}
