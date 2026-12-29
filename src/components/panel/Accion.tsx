'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { guardar, llamar, quitar } from '@/app/panel/acciones'
type Orden = { fn: Parameters<typeof llamar>[0]; args: Record<string, unknown> } | { tabla: string; id: string | number | null; valores: Record<string, unknown> } | { quitar: Parameters<typeof quitar>[0]; id: string | number }
export const ejecutar = (o: Orden) => ('fn' in o ? llamar(o.fn, o.args) : 'quitar' in o ? quitar(o.quitar, o.id) : guardar(o.tabla, o.id, o.valores)).catch(() => ({ ok: false, error: 'Se cortó la conexión. Revisa si se guardó antes de repetir.' }) as { ok: boolean; error?: string; dato?: any })
/** Botón que ejecuta un cambio. Pide confirmación si se indica. */
export default function Accion({ orden, children, confirma, clase = 'b' }: { orden: Orden; children: React.ReactNode; confirma?: string; clase?: string }) {
  const router = useRouter(), [oc, ir] = useTransition(), [err, setErr] = useState('')
  return <span className="accion"><button type="button" className={clase} disabled={oc} onClick={() => { if (confirma && !confirm(confirma)) return; setErr(''); ir(async () => { const r = await ejecutar(orden); if (!r.ok) setErr(r.error ?? ''); router.refresh() }) }}>{oc ? '…' : children}</button>{err && <em className="error" role="alert">{err}</em>}</span>
}
export type Campo = { k: string; t: string; tipo?: 'text' | 'number' | 'date' | 'email' | 'color' | 'area' | 'si' | 'json' | 'pct'; op?: [string, string][]; v?: unknown; req?: boolean; ayuda?: string; paso?: string }
/** Formulario corto: guarda una fila o llama a una función con los campos. */
export function Formulario({ campos, tabla, id = null, fn, fijos = {}, boton = 'Guardar', alGuardar, transformar, caja, ir: destino }: { campos: Campo[]; tabla?: string; id?: string | number | null; fn?: Parameters<typeof llamar>[0]; fijos?: Record<string, unknown>; boton?: string; alGuardar?: string; transformar?: 'gift'; caja?: string; ir?: string }) {
  const router = useRouter(), [oc, ir] = useTransition(), [msj, setMsj] = useState<{ ok: boolean; t: string } | null>(null), [n, setN] = useState(0)
  return <form key={n} className="form" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget), v: Record<string, unknown> = caja ? {} : { ...fijos }
    for (const c of campos) { const x = f.get(c.k); v[c.k] = c.tipo === 'si' ? x === 'on' : c.tipo === 'pct' ? Number(x || 0) / 100 : c.tipo === 'number' ? (x === '' || x === null ? null : Number(x)) : c.tipo === 'date' ? x || null : String(x ?? '').trim() }
    if (transformar === 'gift') { v.codigo = String(v.codigo).toUpperCase(); v.saldo = v.tipo === 'gift_card' ? v.valor : null; if (v.tipo === 'gift_card') v.usos_max = null }
    ir(async () => { const r = await ejecutar(fn ? { fn, args: caja ? { ...fijos, [caja]: v } : v } : { tabla: tabla!, id, valores: v }); setMsj({ ok: r.ok, t: r.ok ? (alGuardar ?? 'Guardado') + (fn === 'equipo_invitar' || fn === 'equipo_clave_sync' ? `: ${r.dato}` : '') : r.error ?? '' }); if (r.ok) { if (destino) { router.push(destino + encodeURIComponent(r.dato)); return } router.refresh(); if (id === null) setN(n + 1) } }) }}>
    {campos.map(c => <label key={c.k} className={'campo ' + (c.tipo ?? '')}>{c.tipo === 'si' ? <><input type="checkbox" name={c.k} defaultChecked={!!c.v} /><span>{c.t}</span></> : <><span>{c.t}</span>{c.op ? <select name={c.k} defaultValue={String(c.v ?? '')}>{c.op.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select> : c.tipo === 'area' ? <textarea name={c.k} defaultValue={String(c.v ?? '')} required={c.req} rows={Math.min(14, 3 + Math.floor(String(c.v ?? '').length / 160))} /> : <input name={c.k} type={c.tipo === 'pct' ? 'number' : c.tipo ?? 'text'} step={c.paso ?? (c.tipo === 'number' ? '0.01' : undefined)} min={c.tipo === 'number' || c.tipo === 'pct' ? 0 : undefined} max={c.tipo === 'pct' ? 100 : undefined} required={c.req} defaultValue={String(c.v ?? '')} />}{c.ayuda && <small>{c.ayuda}</small>}</>}</label>)}
    <button className="b azul" disabled={oc}>{oc ? 'Guardando…' : boton}</button>{msj && <p role="status" className={msj.ok ? 'bien' : 'error'}>{msj.t}</p>}</form>
}
