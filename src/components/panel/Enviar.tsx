'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { emitirDemo, enviarCorreo } from '@/app/panel/acciones'
export default function Enviar({ que, id }: { que: 'correo' | 'comprobante'; id: number }) { const router = useRouter(), [oc, ir] = useTransition(), [m, setM] = useState('')
  return <span className="accion"><button className="b azul" disabled={oc} onClick={() => ir(async () => { const r = await (que === 'correo' ? enviarCorreo(id) : emitirDemo(id)).catch(() => ({ ok: false, error: 'Se cortó la conexión.' })); setM(r.ok ? 'Enviado' : r.error ?? ''); router.refresh() })}>{oc ? 'Enviando…' : que === 'correo' ? 'Enviar prueba' : 'Probar en la demo'}</button>{m && <em role="status">{m}</em>}</span> }
