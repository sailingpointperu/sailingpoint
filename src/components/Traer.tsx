'use client'
import { useEffect, useState } from 'react'
import { entrarConCodigo, misDatos, pedirCodigo, type MisDatos } from '@/lib/acciones'
/** Compra rápida: quien confirma su correo con un código recibe sus datos ya puestos. Sin código no se muestra nada de nadie. */
export default function Traer({ correo, alTraer }: { correo: string; alTraer: (d: MisDatos, manda: boolean) => void }) {
  const [ab, setAb] = useState(false), [c, setC] = useState(''), [cod, setCod] = useState(''), [paso, setPaso] = useState(1), [oc, setOc] = useState(false), [err, setErr] = useState(''), [listo, setListo] = useState('')
  useEffect(() => { misDatos().then(d => { if (d) { alTraer(d, false); setListo(d.correo) } }).catch(() => {}) }, []) // eslint-disable-line
  const seguir = async () => { if (oc) return; setOc(true); setErr(''); try {
    const r = paso === 1 ? await pedirCodigo(c) : await entrarConCodigo(c, cod); if (!r.ok) setErr(r.error); else if (paso === 1) setPaso(2); else { const d = await misDatos(); if (d) { alTraer(d, true); setListo(d.correo) } }
  } catch { setErr('Se cortó la conexión. Inténtalo otra vez.') } finally { setOc(false) } }
  const enter = (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); seguir() } }
  if (listo) return <p className="nota" role="status">Pusimos los datos guardados de {listo}. Revísalos antes de pagar.</p>
  return <div className="traer">{!ab ? <button type="button" className="enlace" onClick={() => { setC(correo); setAb(true) }}>¿Ya nos compraste? Llena todo con un código</button> : <>
    <div className="par"><label className="campo"><span>Correo de tus compras</span><input type="email" autoComplete="email" value={c} onChange={e => { setC(e.target.value); setPaso(1) }} onKeyDown={enter} /></label>{paso === 2 && <label className="campo"><span>Código que te enviamos</span><input inputMode="numeric" autoComplete="one-time-code" value={cod} onChange={e => setCod(e.target.value)} onKeyDown={enter} /></label>}<button type="button" className="boton claro" disabled={oc || !c.includes('@')} onClick={seguir}>{oc ? 'Un momento…' : paso === 1 ? 'Enviarme el código' : 'Traer mis datos'}</button></div>{err ? <p className="error" role="alert">{err}</p> : <p>Así nadie más puede ver tu dirección.</p>}</>}</div>
}
