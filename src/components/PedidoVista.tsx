'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { dejarResena, simularPago } from '@/lib/acciones'
import { ESTADOS, fechaLima, foto, MEDIOS, soles, usd, whatsapp } from '@/lib/reglas'
import type { Catalogo, Pedido } from '@/lib/tipos'
import Repetir from './Repetir'
const PASOS = ['pendiente', 'pagado', 'en_ruta', 'entregado'] as const
export default function PedidoVista({ p, ajustes: a }: { p: Pedido; ajustes: Catalogo['ajustes'] & { transferencia?: string } }) {
  const router = useRouter(), [ocupado, ir] = useTransition(), [msj, setMsj] = useState(''), [est, setEst] = useState(5), [txt, setTxt] = useState(''), [gracias, setGracias] = useState(p.resena)
  const simular = (ok: boolean) => ir(async () => { const r = await simularPago(p.token, ok); setMsj(!r.ok ? r.error : ok ? '' : 'Pago rechazado. No se cobró nada; puedes intentarlo otra vez.'); router.refresh() })
  const paso = PASOS.indexOf(p.estado as never), wsp = whatsapp(a.whatsapp, `Hola, consulto por mi pedido N.º ${p.numero}.`)
  return <>
    <h1>{p.estado === 'pendiente' ? 'Falta tu pago' : p.estado === 'cancelado' ? 'Pedido cancelado' : p.estado === 'pagado' ? '¡Gracias por tu compra!' : ESTADOS[p.estado]}</h1><p>Pedido N.º {p.numero} · {fechaLima(p.creado)}</p>
    {paso >= 0 && <ol className="pasos">{PASOS.map((s, i) => <li key={s} className={i <= paso ? 'hecho' : ''} aria-current={i === paso ? 'step' : undefined}>{s === 'pendiente' ? 'Recibido' : s === 'en_ruta' && p.entrega.tipo === 'recojo' ? 'Listo' : ESTADOS[s]}</li>)}</ol>}
    {p.estado === 'pendiente' && <section className="caja-pago">
      {p.medio_pago === 'transferencia' ? <><h2>Transfiere {usd(p.total)}</h2><p>{a.transferencia}</p><p>Escribe «{p.numero}» en la referencia y envíanos la constancia.</p></> : p.medio_pago === 'yape' ? <><h2>Paga con Yape: {usd(p.total)}</h2><p>{a.yape ? `Yapea en dólares al ${a.yape} y envíanos la constancia.` : 'Escríbenos y te enviamos los datos para yapear.'}</p></> : <><h2>Paga {usd(p.total)} con {MEDIOS[p.medio_pago]}</h2>{!a.modo_prueba && <p>Te enviamos el enlace seguro de pago por WhatsApp.</p>}</>}
      {a.modo_prueba && <div className="simulador"><b>Modo de prueba</b><p>Aquí irá el pago real. Elige qué quieres simular:</p><button className="boton" disabled={ocupado} onClick={() => simular(true)}>Pago aprobado</button><button className="boton claro" disabled={ocupado} onClick={() => simular(false)}>Pago rechazado</button></div>}
      {msj && <p className="error" role="alert">{msj}</p>}</section>}
    {p.documento && <p className="nota">{p.documento.tipo === 'factura' ? 'Factura' : 'Boleta'}: {p.documento.estado === 'emitido' ? <a href={p.documento.enlace ?? '#'}>{p.documento.serie}-{p.documento.numero}</a> : p.documento.estado === 'prueba' ? 'no se emite en la prueba' : 'en proceso, te llegará por correo'}</p>}
    <ul className="lineas">{p.items.map((i, k) => <li key={k}><img src={foto(i.imagen, true)} alt="" width="64" height="64" /><div><b>{i.nombre}</b>{i.detalle && <span>{i.detalle}</span>}<span>{i.cantidad} × {usd(i.precio)}</span></div><strong>{usd(i.precio * i.cantidad)}</strong></li>)}</ul>
    <dl className="cuentas"><dt>Subtotal</dt><dd>{usd(p.subtotal)}</dd><dt>{p.entrega.tipo === 'recojo' ? 'Recojo en Surco' : `Envío a ${p.entrega.distrito}`}</dt><dd>{p.envio === null ? 'Por coordinar' : p.envio ? usd(p.envio) : 'Gratis'}</dd>{p.descuento > 0 && <><dt>Descuento</dt><dd>−{usd(p.descuento)}</dd></>}<dt className="total">Total</dt><dd className="total">{usd(p.total)}</dd></dl><p className="nota">{soles(p.total, p.tipo_cambio)} referencial</p>
    <div className="botones"><Repetir items={p.items} /><a className="boton claro" href={wsp} target="_blank" rel="noreferrer">Consultar por WhatsApp</a></div>
    {p.estado !== 'pendiente' && p.estado !== 'cancelado' && <section className="caja-pago">{gracias ? <p>Gracias por tu reseña.</p> : <form onSubmit={async e => { e.preventDefault(); const r = await dejarResena(p.token, est, txt); if (r.ok) setGracias(true); else setMsj(r.error) }}><h2>¿Cómo te fue?</h2><div className="elige-estrellas" role="radiogroup" aria-label="Estrellas">{[1, 2, 3, 4, 5].map(n => <button key={n} type="button" role="radio" aria-checked={est === n} aria-label={`${n} estrellas`} className={n <= est ? 'si' : ''} onClick={() => setEst(n)}>★</button>)}</div><textarea value={txt} onChange={e => setTxt(e.target.value)} maxLength={1000} placeholder="Cuéntanos qué te pareció" aria-label="Tu reseña" /><button className="boton claro">Enviar reseña</button></form>}</section>}
  </>
}
