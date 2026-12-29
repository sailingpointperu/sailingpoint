'use client'
import { useState } from 'react'
import { ejecutar } from './Accion'
export default function Ajuste({ clave, t, v }: { clave: string; t: string; v: unknown }) { const [x, setX] = useState(String(v ?? '')), [m, setM] = useState('')
  return <form className="ajuste" onSubmit={async e => { e.preventDefault(); const n = Number(x); if (clave === 'tipo_cambio' && !(n > 1 && n < 10)) { setM('Revisa el tipo de cambio.'); return } const r = await ejecutar({ tabla: 'ajustes', id: clave, valores: { valor: clave === 'tipo_cambio' ? { venta: n, fecha: new Date().toISOString().slice(0, 10) } : x.trim() } }); setM(r.ok ? 'Guardado' : r.error ?? '') }}><label className="campo"><span>{t}</span><input value={x} onChange={e => { setX(e.target.value); setM('') }} /></label><button className="b">Guardar</button>{m && <span role="status">{m}</span>}</form> }
