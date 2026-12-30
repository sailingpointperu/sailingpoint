'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { crearPedido, verCupon, type MisDatos } from '@/lib/acciones'
import { guardarLocal, leerLocal, useCarrito, vaciar } from '@/lib/carrito'
import { articulo, medir } from '@/lib/medir'
import { costoEnvio, foto, LIMITE_BOLETA, rucValido, soles, TOPE_YAPE, unidad, usd } from '@/lib/reglas'
import type { Zona } from '@/lib/tipos'
import Direccion from './Direccion'
import Traer from './Traer'

const inicial = { nombre: '', correo: '', celular: '', entrega: 'recojo', distrito: '', otro: '', direccion: '', referencia: '', comprobante: 'boleta', documento: 'DNI', numero: '', ruc: '', razon: '', fiscal: '', conDocumento: false, medio: 'tarjeta', recordar: true, publicidad: false }
type D = typeof inicial
const MEDIOS = [['tarjeta', 'Tarjeta', 'Crédito o débito, Visa, Mastercard y más'], ['yape', 'Yape', 'Desde tu celular'], ['transferencia', 'Transferencia', 'BCP en dólares o interbancaria']]
export default function Pagar({ zonas, tc, prueba }: { zonas: Zona[]; tc: number; prueba: boolean }) {
  const items = useCarrito(), router = useRouter(), form = useRef<HTMLFormElement>(null), clave = useRef('')
  const [d, setD] = useState<D>(inicial), [err, setErr] = useState<Record<string, string>>({}), [enviando, setEnviando] = useState(false), [general, setGeneral] = useState(''), [cupon, setCupon] = useState<{ codigo: string; valor: number } | null>(null), [cod, setCod] = useState(''), [cupErr, setCupErr] = useState(''), [cambio, setCambio] = useState('')
  useEffect(() => { setD(x => ({ ...x, ...leerLocal<Partial<D>>('sp_datos', {}), publicidad: false })) }, [])
  useEffect(() => { if (items.length) medir('begin_checkout', { currency: 'USD', value: items.reduce((s, i) => s + unidad(i) * i.cantidad, 0), items: items.map(articulo) }) }, [items.length > 0]) // eslint-disable-line
  useEffect(() => { clave.current = crypto.randomUUID() }, [items, d, cupon])
  const pon = <K extends keyof D>(k: K, v: D[K]) => { setD(x => ({ ...x, [k]: v })); setErr(e => ({ ...e, [k]: '' })) }
  const sub = items.reduce((s, i) => s + unidad(i) * i.cantidad, 0)
  const envio = d.entrega === 'recojo' ? 0 : d.distrito && d.distrito !== 'otro' ? costoEnvio(zonas, d.distrito, sub) : null
  useEffect(() => { setCupon(null) }, [sub, envio])
  const porCotizar = d.entrega === 'envio' && d.distrito === 'otro'
  const total = Math.max(0, sub + (envio ?? 0) - (cupon?.valor ?? 0)), pideDoc = total * tc > LIMITE_BOLETA, yapeNo = total * tc > TOPE_YAPE
  const zona = zonas.find(z => z.distrito === d.distrito), faltaGratis = d.entrega === 'envio' && zona?.gratisDesde && sub < zona.gratisDesde ? zona.gratisDesde - sub : 0
  const porTarifa = useMemo(() => [...zonas].sort((a, b) => a.distrito.localeCompare(b.distrito, 'es')), [zonas])
  if (!items.length && !enviando) return <div className="vacio"><p>Tu carrito está vacío.</p><Link className="boton" href="/productos">Ver productos</Link></div>

  /** Lo guardado llena lo que falta; si la persona acaba de confirmar su correo, manda lo guardado. */
  const traer = (m: MisDatos, manda: boolean) => setD(x => {
    const en = zonas.find(z => z.distrito === m.distrito), n: Partial<D> = { nombre: m.nombre, correo: m.correo, celular: m.celular, distrito: m.distrito ? en ? m.distrito : 'otro' : '', otro: en ? '' : m.distrito || m.ciudad, direccion: m.direccion, referencia: m.referencia, ruc: m.ruc, razon: m.razon, fiscal: m.fiscal, ...(m.documento ? { numero: m.documento, documento: ['DNI', 'CE', 'Pasaporte'].includes(m.tipo) ? m.tipo : 'DNI' } : {}), ...(manda ? { entrega: m.entrega === 'envio' ? 'envio' : 'recojo', comprobante: m.comprobante === 'factura' ? 'factura' : 'boleta', ...(MEDIOS.some(k => k[0] === m.medio) ? { medio: m.medio } : {}) } : {}) }
    return { ...x, ...Object.fromEntries(Object.entries(n).filter(([k, v]) => v && (manda || !x[k as keyof D]))) } })
  const validar = () => {
    const e: Record<string, string> = {}
    if (d.nombre.trim().length < 2) e.nombre = 'Escribe tu nombre y apellido.'
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(d.correo.trim())) e.correo = 'Revisa el correo.'
    if (!/^\d{7,15}$/.test(d.celular.replace(/\D/g, ''))) e.celular = 'Revisa el celular.'
    if (d.entrega === 'envio') { if (!d.distrito) e.distrito = 'Elige tu distrito.'; if (d.distrito === 'otro' && d.otro.trim().length < 2) e.otro = 'Escribe la ciudad o distrito.'; if (d.direccion.trim().length < 4) e.direccion = 'Escribe la dirección.' }
    if (d.comprobante === 'factura') { if (!rucValido(d.ruc.trim())) e.ruc = 'El RUC no es válido.'; if (d.razon.trim().length < 3) e.razon = 'Escribe la razón social.'; if (d.fiscal.trim().length < 5) e.fiscal = 'Escribe la dirección fiscal.' }
    else if (pideDoc || d.conDocumento) { if (d.documento === 'DNI' ? !/^\d{8}$/.test(d.numero.trim()) : d.numero.trim().length < 5) e.numero = d.documento === 'DNI' ? 'El DNI tiene 8 números.' : 'Revisa el documento.' }
    if (d.medio === 'yape' && yapeNo) e.medio = 'Yape permite hasta S/ 2,000 por pago. Elige otro medio.'
    return e
  }
  const enviar = async (ev: React.FormEvent) => {
    ev.preventDefault(); if (enviando) return
    const e = validar(); setErr(e); setGeneral('')
    const primero = Object.keys(e)[0]; if (primero) { (form.current?.elements.namedItem(primero) as HTMLElement | null)?.focus?.(); return }
    setEnviando(true)
    const r = await crearPedido({
      clave: clave.current, nombre: d.nombre, correo: d.correo, celular: d.celular, acepta_publicidad: d.publicidad, medio_pago: d.medio, cupon: cupon?.codigo, items: items.map(({ id, cantidad }) => ({ id, cantidad })),
      entrega: d.entrega === 'recojo' ? { tipo: 'recojo' } : { tipo: 'envio', distrito: d.distrito === 'otro' ? d.otro : d.distrito, direccion: d.direccion, referencia: d.referencia },
      comprobante: d.comprobante === 'factura' ? { tipo: 'factura', documento: 'RUC', numero: d.ruc.trim(), razon: d.razon.trim(), direccion: d.fiscal.trim() } : { tipo: 'boleta', ...(pideDoc || d.conDocumento ? { documento: d.documento, numero: d.numero.trim() } : {}) },
    }).catch(() => ({ ok: false as const, error: 'Se cortó la conexión. Tu pedido no se duplicará si lo intentas otra vez.' }))
    if (!r.ok) { setGeneral(r.error); setEnviando(false); return }
    if (d.recordar) guardarLocal('sp_datos', { ...d, publicidad: false }); else localStorage.removeItem('sp_datos')
    guardarLocal('sp_pedidos', [r.dato.token, ...leerLocal<string[]>('sp_pedidos', [])].slice(0, 10)); vaciar(); router.push(`/pedido/${r.dato.token}`)
  }
  const campo = (k: keyof D, etiqueta: string, x: React.InputHTMLAttributes<HTMLInputElement> = {}) => <label className="campo"><span>{etiqueta}</span><input name={k} value={String(d[k])} onChange={e => pon(k, e.target.value as never)} aria-invalid={!!err[k]} aria-describedby={err[k] ? `e-${k}` : undefined} {...x} />{err[k] && <em id={`e-${k}`} className="error">{err[k]}</em>}</label>
  const radio = (k: 'entrega' | 'comprobante' | 'medio', v: string, t: string, s?: string, no = false) => <label key={v} className={'radio' + (d[k] === v ? ' activo' : '') + (no ? ' no' : '')}><input type="radio" name={k} checked={d[k] === v} disabled={no} onChange={() => pon(k, v)} /><span><b>{t}</b>{s && <small>{s}</small>}</span></label>
  return (
    <form ref={form} className="dos-columnas pagar" onSubmit={enviar} noValidate>
      <div>
        <section><h2>1. Tus datos</h2><Traer correo={d.correo} alTraer={traer} />{campo('nombre', 'Nombre y apellido', { autoComplete: 'name' })}<div className="par">{campo('celular', 'Celular', { type: 'tel', autoComplete: 'tel', inputMode: 'tel' })}{campo('correo', 'Correo', { type: 'email', autoComplete: 'email' })}</div>
          <label className="check quiero"><input type="checkbox" checked={d.publicidad} onChange={e => pon('publicidad', e.target.checked)} /><span><b>Sí, quiero ofertas y novedades por correo</b><small>Puedes darte de baja cuando quieras.</small></span></label></section>
        <section><h2>2. Entrega</h2><div className="radios">{radio('entrega', 'recojo', 'Recojo gratis', 'En Surco, entre Av. Primavera y Panamericana')}{radio('entrega', 'envio', 'Envío a domicilio', 'Desde US$ 4.50, 1 a 4 días hábiles')}</div>
          {d.entrega === 'envio' && <><label className="campo"><span>Distrito</span><select name="distrito" value={d.distrito} onChange={e => { pon('distrito', e.target.value); setCambio('') }} aria-invalid={!!err.distrito}><option value="">Elige</option>{porTarifa.map(z => <option key={z.distrito}>{z.distrito}</option>)}<option value="otro">Otro distrito o provincia</option></select>{err.distrito && <em className="error">{err.distrito}</em>}{cambio && <small className="duda" role="status">{cambio}</small>}</label>
            {d.distrito === 'otro' && <>{campo('otro', 'Ciudad o distrito')}<p className="nota">Todavía no pagas. Calculamos tu envío, te avisamos por WhatsApp y recibes un enlace para pagar todo junto.</p></>}<Direccion valor={d.direccion} distrito={d.distrito} otro={d.otro} error={err.direccion} alCambiar={v => pon('direccion', v)} alElegir={x => { pon('direccion', x.texto); const z = x.zona ?? (d.distrito && d.distrito !== 'otro' ? 'otro' : null); if (z && z !== d.distrito) { pon('distrito', z); if (z === 'otro') pon('otro', x.distrito); setCambio(`Esa dirección está en ${x.distrito}: actualizamos el distrito y el envío.`) } else { if (d.distrito === 'otro') pon('otro', x.distrito); setCambio('') } }} />{campo('referencia', 'Referencia (opcional)')}
            {faltaGratis > 0 && <p className="nota">Te faltan {usd(faltaGratis)} para el envío gratis.</p>}</>}</section>
        <section><h2>3. Comprobante</h2><div className="radios">{radio('comprobante', 'boleta', 'Boleta')}{radio('comprobante', 'factura', 'Factura')}</div>
          {d.comprobante === 'factura' ? <><div className="par">{campo('ruc', 'RUC', { inputMode: 'numeric', maxLength: 11 })}{campo('razon', 'Razón social', { autoComplete: 'organization' })}</div>{campo('fiscal', 'Dirección fiscal', { placeholder: 'Como figura en la ficha RUC' })}{d.entrega === 'envio' && d.direccion.trim().length > 4 && !d.fiscal && <button type="button" className="enlace" onClick={() => pon('fiscal', [d.direccion.trim(), d.distrito === 'otro' ? d.otro.trim() : d.distrito].filter(Boolean).join(', '))}>Usar la misma dirección de entrega</button>}</>
            : <>{pideDoc ? <p className="nota">Tu compra supera S/ 700: SUNAT pide un documento.</p> : <label className="check"><input type="checkbox" checked={d.conDocumento} onChange={e => pon('conDocumento', e.target.checked)} />Quiero la boleta con mi documento</label>}
              {(pideDoc || d.conDocumento) && <div className="par"><label className="campo"><span>Documento</span><select value={d.documento} onChange={e => pon('documento', e.target.value)}><option>DNI</option><option value="CE">Carné de extranjería</option><option>Pasaporte</option></select></label>{campo('numero', 'Número', { inputMode: d.documento === 'DNI' ? 'numeric' : 'text' })}</div>}</>}</section>
        <section><h2>4. Pago</h2><div className="radios medios">{MEDIOS.map(([v, t, s]) => radio('medio', v, t, v === 'yape' && yapeNo ? 'Hasta S/ 2,000 por pago' : s, v === 'yape' && yapeNo))}</div>{err.medio && <em className="error">{err.medio}</em>}{d.medio !== 'tarjeta' && <p className="nota">Separamos tus productos cuando confirmamos el pago. Hasta entonces, están sujetos a stock.</p>}</section>
        <label className="check"><input type="checkbox" checked={d.recordar} onChange={e => pon('recordar', e.target.checked)} />Recordar mis datos en este equipo</label>
      </div>
      <aside className="resumen">
        <h2>Tu pedido</h2><ul>{items.map(i => <li key={i.id}><img src={foto(i.imagen, true)} alt="" width="48" height="48" /><span>{i.nombre}<small>{i.detalle && i.detalle + ' · '}{i.cantidad}{i.porMetro ? ' m' : ' u.'}</small></span><b>{usd(unidad(i) * i.cantidad)}</b></li>)}</ul>
        <div className="cupon">{cupon ? <p>Código <b>{cupon.codigo}</b> <button type="button" className="enlace" onClick={() => setCupon(null)}>Quitar</button></p> : <><input value={cod} onChange={e => setCod(e.target.value)} placeholder="Cupón o gift card" aria-label="Cupón o gift card" /><button type="button" className="boton claro" disabled={cod.trim().length < 4} onClick={async () => { const r = await verCupon(cod, sub, envio ?? 0); if (r.ok) { setCupon({ codigo: cod.trim().toUpperCase(), valor: r.dato }); setCupErr('') } else setCupErr(r.error) }}>Aplicar</button></>}</div>{cupErr && <em className="error" role="alert">{cupErr}</em>}
        <dl><dt>Subtotal</dt><dd>{usd(sub)}</dd><dt>{d.entrega === 'recojo' ? 'Recojo' : 'Envío'}</dt><dd>{d.entrega === 'envio' && envio === null ? (d.distrito ? 'Por calcular' : 'Elige distrito') : envio ? usd(envio) : 'Gratis'}</dd>{cupon && <><dt>Descuento</dt><dd>−{usd(cupon.valor)}</dd></>}<dt className="total">{porCotizar ? 'Total sin envío' : 'Total'}</dt><dd className="total">{usd(total)}</dd></dl>
        <p className="nota">{soles(total, tc)} referencial. Se cobra en dólares.</p>{general && <p className="error caja" role="alert">{general}</p>}
        <button className="boton ancho" disabled={enviando}>{enviando ? 'Creando pedido…' : porCotizar ? 'Pedir costo de envío' : `${d.medio === 'transferencia' ? 'Hacer pedido' : 'Pagar'} ${usd(total)}`}</button>
        <p className="nota">Al continuar aceptas los <Link href="/info/terminos">términos</Link> y la <Link href="/info/privacidad">política de privacidad</Link>.{prueba && ' Prueba: no se cobra nada.'}</p>
      </aside>
    </form>
  )
}
