'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { enviarCotizacion } from '@/app/panel/acciones'
/** Borrador de la respuesta. Nada sale sin que una persona lo apruebe aquí o lo envíe desde Gmail. */
export default function CorreoCotizacion({ numero, para, asunto, texto }: { numero: string; para: string; asunto: string; texto: string }) {
  const router = useRouter(), [a, setA] = useState(asunto), [t, setT] = useState(texto), [oc, setOc] = useState(false), [m, setM] = useState<{ ok: boolean; t: string } | null>(null)
  return <div className="form uno"><label className="campo"><span>Para</span><input value={para} readOnly /></label><label className="campo"><span>Asunto</span><input value={a} onChange={e => setA(e.target.value)} /></label><label className="campo area"><span>Mensaje</span><textarea rows={14} value={t} onChange={e => setT(e.target.value)} /></label>
    <div className="botones"><button type="button" className="b azul" disabled={oc} onClick={async () => { if (!confirm(`¿Enviar la cotización a ${para}?`)) return; setOc(true); setM(null); const r = await enviarCotizacion(numero, a, t).catch(() => ({ ok: false, error: 'Se cortó la conexión. Revisa si salió antes de repetir.', dato: '' })); setOc(false); setM({ ok: r.ok, t: r.ok ? r.dato : r.error ?? '' }); router.refresh() }}>{oc ? 'Enviando…' : 'Aprobar y enviar'}</button><a className="b" href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(para)}&su=${encodeURIComponent(a)}&body=${encodeURIComponent(t)}`} target="_blank" rel="noreferrer">Abrir en Gmail</a></div>
    <small>Si la envías desde Gmail, marca aquí arriba «Marcar enviada».</small>{m && <p role="status" className={m.ok ? 'bien' : 'error'}>{m.t}</p>}</div>
}
