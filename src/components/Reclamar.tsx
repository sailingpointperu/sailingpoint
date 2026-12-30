'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { crearReclamo } from '@/lib/acciones'
/** Formulario del Libro de Reclamaciones. La base vuelve a revisar todo. */
export default function Reclamar() {
  const router = useRouter(), clave = useRef(''), [menor, setMenor] = useState(false), [oc, setOc] = useState(false), [err, setErr] = useState('')
  useEffect(() => { clave.current = crypto.randomUUID() }, [])
  const enviar = async (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); if (oc) return
    const f = new FormData(e.currentTarget), v = (k: string) => String(f.get(k) ?? '').trim(); setErr(''); setOc(true)
    const r = await crearReclamo({ clave: clave.current, nombre: v('nombre'), domicilio: v('domicilio'), tipo_doc: v('tipo_doc'), documento: v('documento'), telefono: v('telefono'), correo: v('correo'), apoderado: menor ? { nombre: v('a_nombre'), domicilio: v('a_domicilio'), telefono: v('a_telefono'), correo: v('a_correo') } : null,
      bien: v('bien'), descripcion: v('descripcion'), pedido: v('pedido'), monto: v('monto').replace(',', '.'), moneda: v('moneda'), tipo: v('tipo'), detalle: v('detalle'), solicitud: v('solicitud'), responder_por: v('responder_por'), quiere_copia: f.get('quiere_copia') === 'on', conforme: f.get('conforme') === 'on' }).catch(() => ({ ok: false as const, error: 'Se cortó la conexión. Tu hoja no se duplicará si lo intentas otra vez.' }))
    if (r.ok) router.push(`/libro-de-reclamaciones/${r.dato}`); else { setErr(r.error); setOc(false) } }
  const campo = (k: string, t: string, x: React.InputHTMLAttributes<HTMLInputElement> = {}) => <label className="campo"><span>{t}</span><input name={k} required maxLength={300} {...x} /></label>
  const area = (k: string, t: string, max: number) => <label className="campo"><span>{t}</span><textarea name={k} required rows={5} maxLength={max} /></label>
  const radio = (k: string, v: string, t: string, s: string, primero = false) => <label className="radio"><input type="radio" name={k} value={v} required defaultChecked={primero} /><span><b>{t}</b><small>{s}</small></span></label>
  return <form className="pagar reclamar" onSubmit={enviar}>
    <section><h2>1. Tus datos</h2>{campo('nombre', 'Nombre completo', { autoComplete: 'name' })}{campo('domicilio', 'Domicilio', { autoComplete: 'street-address' })}
      <div className="par"><label className="campo"><span>Documento</span><select name="tipo_doc"><option>DNI</option><option value="CE">Carné de extranjería</option><option>Pasaporte</option><option>RUC</option></select></label>{campo('documento', 'Número', { maxLength: 20 })}</div>
      <div className="par">{campo('telefono', 'Teléfono', { type: 'tel', autoComplete: 'tel', maxLength: 40 })}{campo('correo', 'Correo', { type: 'email', autoComplete: 'email' })}</div>
      <label className="check"><input type="checkbox" checked={menor} onChange={e => setMenor(e.target.checked)} />El consumidor es menor de edad</label>
      {menor && <><h3>Padre, madre o representante</h3>{campo('a_nombre', 'Nombre completo')}{campo('a_domicilio', 'Domicilio')}<div className="par">{campo('a_telefono', 'Teléfono', { type: 'tel', maxLength: 40 })}{campo('a_correo', 'Correo', { type: 'email' })}</div></>}</section>
    <section><h2>2. Producto o servicio</h2><div className="radios">{radio('bien', 'producto', 'Producto', 'Algo que compraste', true)}{radio('bien', 'servicio', 'Servicio', 'Envío, clase u otro')}</div>{campo('descripcion', 'Descripción')}
      {campo('pedido', 'Número de pedido o comprobante (opcional)', { required: false, maxLength: 60 })}<div className="par">{campo('monto', 'Monto reclamado (opcional)', { required: false, inputMode: 'decimal', pattern: '[0-9]{1,7}([.,][0-9]{1,2})?', title: 'Solo números, por ejemplo 45.50' })}<label className="campo"><span>Moneda</span><select name="moneda"><option value="USD">Dólares</option><option value="PEN">Soles</option></select></label></div></section>
    <section><h2>3. Reclamo o queja</h2><div className="radios">{radio('tipo', 'reclamo', 'Reclamo', 'Disconformidad con el producto o servicio')}{radio('tipo', 'queja', 'Queja', 'Malestar por la atención recibida')}</div>{area('detalle', 'Qué pasó', 5000)}{area('solicitud', 'Qué pides', 3000)}</section>
    <section><h2>4. Respuesta</h2><div className="radios">{radio('responder_por', 'correo', 'Por correo electrónico', 'Al correo que escribiste', true)}{radio('responder_por', 'carta', 'Por carta', 'A tu domicilio')}</div>
      <label className="check"><input type="checkbox" name="quiere_copia" defaultChecked />Quiero una copia de mi hoja por correo</label><label className="check"><input type="checkbox" name="conforme" required />Estoy conforme con lo escrito en esta hoja</label></section>
    {err && <p className="error caja" role="alert">{err}</p>}<button className="boton" disabled={oc}>{oc ? 'Registrando…' : 'Registrar mi hoja'}</button>
    <p className="nota">Usamos estos datos solo para atender tu reclamo o queja y cumplir la ley. Más detalle en la <Link href="/info/privacidad">política de privacidad</Link>.</p></form>
}
