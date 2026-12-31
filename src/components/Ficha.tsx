'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { pedirAviso } from '@/lib/acciones'
import { articulo, medir } from '@/lib/medir'
import { detalleVariante, foto, precioDe, precioPor, soles, usd, whatsapp, proxima, vuelve } from '@/lib/reglas'
import { agregarSiHay } from '@/lib/stock'
import type { Catalogo, Producto } from '@/lib/tipos'
import Cotizar from './Cotizar'
import { Wsp } from './iconos'
import Texto from './Texto'
import Zoom from './Zoom'

export default function Ficha({ p: original, barcos, ajustes }: { p: Producto; barcos: { slug: string; nombre: string }[]; ajustes: Catalogo['ajustes'] }) {
  const router = useRouter()
  // Tiendada guarda valores sin variante: solo se ofrecen los que existen.
  const p = { ...original, opciones: original.opciones.map(o => ({ ...o, valores: o.valores.filter(x => original.variantes.some(v => v.opciones[o.id] === x.id)) })).filter(o => o.valores.length) }
  const unicas = Object.fromEntries(p.opciones.filter(o => o.valores.length === 1).map(o => [o.id, o.valores[0].id]))
  const [sel, setSel] = useState<Record<string, string>>(unicas), [img, setImg] = useState(p.imagenes[0] ?? null), [n, setN] = useState(1), [falta, setFalta] = useState(false), [aviso, setAviso] = useState(''), [corto, setCorto] = useState(''), [oc, setOc] = useState(false)
  useEffect(() => { medir('view_item', { currency: 'USD', items: [{ item_id: original.id, item_name: original.nombre }] }) }, [original.id, original.nombre])
  const casa = (v: Producto['variantes'][number], s: Record<string, string>) => p.opciones.every(o => !s[o.id] || v.opciones[o.id] === s[o.id])
  const v = p.variantes.length === 1 ? p.variantes[0] : p.opciones.every(o => sel[o.id]) ? p.variantes.find(x => casa(x, sel)) ?? null : null
  const minimo = p.variantes.filter(x => x.precio !== null && casa(x, sel)).sort((a, b) => precioDe(a)! - precioDe(b)!)[0], ver = v ?? minimo
  const rebajas = (p.porCantidad ?? []).filter(t => ver?.precio != null && t.precio < precioDe(ver)!), tramo = v && rebajas.filter(t => t.desde <= n).at(-1)
  const hay = v ? v.hay : p.variantes.some(x => x.hay), agotada = !p.cotizar && (v ? !v.hay : !p.variantes.some(x => x.hay)), variosPrecios = !v && new Set(p.variantes.map(precioDe)).size > 1
  const vienen = p.variantes.filter(x => x.llega && casa(x, sel)), llega = v ? v.llega : proxima(vienen)
  const elegir = (o: string, x: string) => { const s = { ...sel, [o]: sel[o] === x && !unicas[o] ? '' : x }; setSel(s); setFalta(false); setCorto(''); const f = p.variantes.find(q => q.imagen && s[o] && q.opciones[o] === s[o] && casa(q, s)) ?? p.variantes.find(q => q.imagen && s[o] && q.opciones[o] === s[o]); if (f?.imagen) setImg(f.imagen) }
  const fotos = [...new Set([...p.imagenes, ...p.variantes.map(x => x.imagen).filter(Boolean) as string[]])]
  const detalle = v ? detalleVariante(p, v.opciones) : ''
  const sumar = async (pagar: boolean) => { if (!v) { setFalta(true); return } if (oc) return; setOc(true); const r = await agregarSiHay({ id: v.id, slug: p.slug, nombre: p.nombre, detalle, imagen: v.imagen ?? p.imagenes[0] ?? null, precio: precioDe(v)!, cantidad: n, porMetro: p.porMetro, porCantidad: p.porCantidad }); setOc(false); setCorto(r.error); if (!r.error && pagar) router.push('/pagar') }
  const wsp = whatsapp(ajustes.whatsapp, `Hola, me interesa: ${p.nombre}${detalle ? ` (${detalle})` : ''}.`)
  return (
    <div className="ficha">
      <div className="galeria"><Zoom img={img} fotos={fotos} nombre={p.nombre} elegir={setImg} />
        {fotos.length > 1 && <div className="minis">{fotos.map((f, i) => <button key={f} aria-label={`Foto ${i + 1}`} aria-current={f === img} onClick={() => setImg(f)}><img src={foto(f, true)} alt="" loading="lazy" /></button>)}</div>}</div>
      <div className="datos">
        {p.marca && <span className="marca">{p.marca}</span>}<h1>{p.nombre}</h1>
        <div className="sellos">{p.homologado === true && <span>Homologado</span>}{p.homologado === false && <span className="no">No homologado</span>}{p.segunda && <span className="no">Segunda mano</span>}{barcos.length > 4 ? <Link href="/barco">Sirve en varios barcos y deportes</Link> : barcos.map(b => <Link key={b.slug} href={`/barco/${b.slug}`}>Para {b.nombre}</Link>)}</div>
        {p.cotizar || !ver || ver.precio === null ? <p className="precio-grande">Precio a cotizar</p> : <p className="precio-grande">{variosPrecios && <small>Desde </small>}{usd(precioDe(ver)!)}{p.porMetro && <small> por metro</small>}{ver.oferta !== null && <s>{usd(ver.precio)}</s>}<span>{soles(precioDe(ver)!, ajustes.tipo_cambio.venta)} referencial · incluye IGV</span></p>}
        {!p.cotizar && rebajas.length > 0 && <div className="por-cantidad"><b>Lleva más y paga menos</b><ul>{rebajas.map(t => <li key={t.desde} className={t === tramo ? 'activo' : ''}>Desde {t.desde} {p.porMetro ? 'metros' : 'unidades'}: <b>{usd(t.precio)}</b> {p.porMetro ? 'por metro' : 'cada una'}</li>)}</ul></div>}
        {p.opciones.map(o => <fieldset key={o.id} className={falta && !sel[o.id] ? 'opcion falta' : 'opcion'}><legend>{o.nombre}{sel[o.id] && <>: <b>{o.valores.find(x => x.id === sel[o.id])?.nombre}</b></>}{falta && !sel[o.id] && <em>Elige una opción</em>}</legend>
          <div>{o.valores.map(x => { const ok = p.variantes.some(q => q.opciones[o.id] === x.id && (q.hay || p.cotizar) && p.opciones.every(k => k.id === o.id || !sel[k.id] || q.opciones[k.id] === sel[k.id])); return <button key={x.id} type="button" className={(o.tipo === 'color' ? 'color' : 'talla') + (ok ? '' : ' sin')} aria-pressed={sel[o.id] === x.id} aria-label={x.nombre + (ok ? '' : ', agotado')} title={x.nombre} onClick={() => elegir(o.id, x.id)}>{o.tipo === 'color' ? <i style={{ background: x.color ?? '#ccc' }} /> : x.nombre}</button> })}</div></fieldset>)}
        {p.cotizar ? <><Cotizar producto={p.id} detalle={detalle} /><a className="consulta" href={whatsapp(ajustes.whatsapp, `Hola, quiero cotizar: ${p.nombre}${detalle ? ` (${detalle})` : ''}.`)} target="_blank" rel="noreferrer"><Wsp t={20} /> O cotizar por WhatsApp</a></>
          : agotada ? <div className="agotado-caja"><b>Agotado{v && p.variantes.length > 1 ? ' en esta opción' : ''}</b>{llega && <p className="vuelve">{vuelve(llega)}{!v && p.variantes.length > 1 && `: ${vienen.filter(x => x.llega === llega).map(x => detalleVariante(p, x.opciones)).join('; ')}`}</p>}<p>Te avisamos cuando llegue o lo traemos a pedido.</p>
            {aviso === 'ok' ? <p role="status">Listo, anotamos tu correo.</p> : <form onSubmit={async e => { e.preventDefault(); const r = await pedirAviso(p.id, String(new FormData(e.currentTarget).get('correo'))); setAviso(r.ok ? 'ok' : r.error) }}><input name="correo" type="email" required placeholder="Tu correo" aria-label="Tu correo" autoComplete="email" /><button className="boton">Avísame</button></form>}{aviso && aviso !== 'ok' && <p className="error" role="alert">{aviso}</p>}
            <details><summary className="boton claro ancho">Pedir a pedido</summary><Cotizar producto={p.id} detalle={detalle} titulo="Lo traemos para ti" /></details></div>
          : <><div className="compra"><div className="cantidad"><button type="button" aria-label="Menos" onClick={() => { setN(Math.max(1, n - 1)); setCorto('') }}>−</button><input type="number" min="1" max="1000" value={n} onChange={e => { setN(Math.max(1, Math.min(1000, Math.floor(Number(e.target.value)) || 1))); setCorto('') }} aria-label={p.porMetro ? 'Metros' : 'Cantidad'} /><button type="button" aria-label="Más" onClick={() => setN(Math.min(1000, n + 1))}>+</button>{p.porMetro && <span>metros</span>}</div>
              <button className="boton" disabled={oc} onClick={() => sumar(false)}>Agregar al carrito</button></div>{corto && <p className="error corto" role="alert">{corto}</p>}
            <button className="boton ancho oscuro" disabled={oc} onClick={() => sumar(true)}>Comprar ahora{p.porMetro && v ? ` · ${usd(precioPor(precioDe(v)!, p.porCantidad, n) * n)}` : ''}</button>{v?.pocas && <p className="pocas">Quedan pocas unidades</p>}</>}
        {!p.cotizar && hay && <ul className="ventajas"><li>Recojo gratis en Surco o envío de 1 a 4 días hábiles</li><li>Envío gratis desde US$ 150 en distritos de la zona 1</li><li><Link href="/info/cambios-y-devoluciones">2 semanas para cambios y devoluciones</Link></li></ul>}
        {!p.cotizar && <a className="consulta" href={wsp} target="_blank" rel="noreferrer"><Wsp t={20} /> Consultar por WhatsApp</a>}
        {p.descripcion && <section className="descripcion"><h2>Descripción</h2><Texto t={p.descripcion} /></section>}
      </div>
    </div>
  )
}
