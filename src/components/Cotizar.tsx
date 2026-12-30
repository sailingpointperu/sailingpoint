'use client'
import { useEffect, useState } from 'react'
import { pedirCotizacion } from '@/lib/acciones'
import { leerLocal } from '@/lib/carrito'
/** Pide la cotización dejando el correo. El equipo la recibe en su panel y responde por correo. */
export default function Cotizar({ producto, detalle, titulo = 'Pide tu cotización' }: { producto: string; detalle: string; titulo?: string }) {
  const [est, setEst] = useState<'' | 'va' | 'ok'>(''), [err, setErr] = useState(''), [d, setD] = useState({ nombre: '', correo: '', celular: '' })
  useEffect(() => { const x = leerLocal<Partial<typeof d>>('sp_datos', {}); setD({ nombre: x.nombre ?? '', correo: x.correo ?? '', celular: x.celular ?? '' }) }, [])
  if (est === 'ok') return <section className="cotizar" role="status"><h2>Recibimos tu solicitud</h2><p>Te enviaremos la cotización a <b>{d.correo}</b>.</p></section>
  const c = (k: keyof typeof d, t: string, x: React.InputHTMLAttributes<HTMLInputElement>) => <label className="campo"><span>{t}</span><input name={k} value={d[k]} onChange={e => setD({ ...d, [k]: e.target.value })} {...x} /></label>
  return <section className="cotizar"><h2>{titulo}</h2><p>Déjanos tu correo y te enviamos precio y tiempo de entrega.</p>
    <form onSubmit={async e => { e.preventDefault(); if (est) return; setEst('va'); setErr(''); const f = new FormData(e.currentTarget), r = await pedirCotizacion({ ...d, producto, detalle, cantidad: String(f.get('cantidad') ?? '1'), mensaje: String(f.get('mensaje') ?? '') }).catch(() => ({ ok: false as const, error: 'Se cortó la conexión. Inténtalo otra vez.' })); if (r.ok) setEst('ok'); else { setErr(r.error); setEst('') } }}>
      {c('nombre', 'Nombre', { required: true, minLength: 2, autoComplete: 'name' })}{c('correo', 'Correo', { required: true, type: 'email', autoComplete: 'email' })}<div className="par">{c('celular', 'Celular (opcional)', { type: 'tel', autoComplete: 'tel' })}<label className="campo"><span>Cantidad</span><input name="cantidad" type="number" min="1" max="9999" defaultValue="1" /></label></div>
      <label className="campo"><span>¿Algo que debamos saber? (opcional)</span><textarea name="mensaje" maxLength={1000} placeholder={detalle || 'Color, vela, accesorios…'} /></label>
      {err && <p className="error" role="alert">{err}</p>}<button className="boton" disabled={!!est}>{est ? 'Enviando…' : 'Enviar solicitud'}</button></form></section>
}
