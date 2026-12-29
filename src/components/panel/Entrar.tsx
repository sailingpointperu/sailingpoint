'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { activar, entrar } from '@/app/panel/acciones'
export default function Entrar({ nuevo = false, correoInicial = '' }: { nuevo?: boolean; correoInicial?: string }) {
  const router = useRouter(), [err, setErr] = useState(''), [oc, setOc] = useState(false)
  return <main className="entrar"><form onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget), v = (k: string) => String(f.get(k) ?? ''); setOc(true); setErr('')
    const r = await (nuevo ? activar(v('correo'), v('codigo'), v('clave')) : entrar(v('correo'), v('clave'))).catch(() => ({ ok: false, error: 'Se cortó la conexión.' })); if (r.ok) router.push('/panel'); else { setErr(r.error ?? ''); setOc(false) } }}>
    <img src="/logo.webp" alt="Sailing Point" width="72" height="72" /><h1>{nuevo ? 'Activa tu cuenta' : 'Panel Sailing Point'}</h1>
    <label className="campo"><span>Correo</span><input name="correo" type="email" required autoComplete="username" defaultValue={correoInicial} /></label>
    {nuevo && <label className="campo"><span>Código de invitación</span><input name="codigo" required autoComplete="off" /></label>}
    <label className="campo"><span>{nuevo ? 'Crea tu contraseña (10 caracteres o más)' : 'Contraseña'}</span><input name="clave" type="password" required minLength={nuevo ? 10 : 1} autoComplete={nuevo ? 'new-password' : 'current-password'} /></label>
    {err && <p className="error" role="alert">{err}</p>}<button className="b azul" disabled={oc}>{oc ? 'Entrando…' : nuevo ? 'Activar y entrar' : 'Entrar'}</button>
    <Link href={nuevo ? '/panel/entrar' : '/panel/activar'}>{nuevo ? 'Ya tengo cuenta' : 'Tengo un código de invitación'}</Link></form></main>
}
