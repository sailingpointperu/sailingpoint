'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { copiaReclamo, emitirDemo, enviarCorreo } from '@/app/panel/acciones'
export default function Enviar({ que, id }: { que: 'correo' | 'comprobante' | 'reclamo'; id: number | string }) { const router = useRouter(), [oc, ir] = useTransition(), [m, setM] = useState('')
  return <span className="accion"><button className="b azul" disabled={oc} onClick={() => ir(async () => { const r = await (que === 'correo' ? enviarCorreo(Number(id)) : que === 'reclamo' ? copiaReclamo(String(id)) : emitirDemo(Number(id))).catch(() => ({ ok: false, error: 'Se cortó la conexión.' })); setM(r.ok ? 'Enviado' : r.error ?? ''); router.refresh() })}>{oc ? 'Enviando…' : que === 'correo' ? 'Enviar prueba' : que === 'reclamo' ? 'Enviar la copia' : 'Probar en la demo'}</button>{m && <em role="status">{m}</em>}</span> }
