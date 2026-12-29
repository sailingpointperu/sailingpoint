'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { entrarConCodigo, pedirCodigo, salir, verPedidos } from '@/lib/acciones'
import { leerLocal } from '@/lib/carrito'
import { ESTADOS, fechaLima, usd } from '@/lib/reglas'
import type { Pedido } from '@/lib/tipos'
import Repetir from './Repetir'
export default function Cuenta({ cuenta }: { cuenta: { correo: string; pedidos: Pedido[] } | null }) {
  const router = useRouter(), [locales, setLocales] = useState<Pedido[] | null>(null), [correo, setCorreo] = useState(''), [cod, setCod] = useState(''), [paso, setPaso] = useState(1), [msj, setMsj] = useState('')
  useEffect(() => { const t = leerLocal<string[]>('sp_pedidos', []); if (t.length) verPedidos(t).then(setLocales).catch(() => setLocales([])); else setLocales([]) }, [])
  const lista = [...(cuenta?.pedidos ?? []), ...(locales ?? []).filter(l => !cuenta?.pedidos.some(p => p.token === l.token))]
  return <>
    {cuenta && <p>Entraste como {cuenta.correo}. <button className="enlace" onClick={async () => { await salir(); router.refresh() }}>Salir</button></p>}
    {lista.map(p => <article key={p.token} className="pedido-mini"><div><Link href={`/pedido/${p.token}`}><b>Pedido N.º {p.numero}</b></Link><span className={'estado ' + p.estado}>{ESTADOS[p.estado]}</span></div><p>{fechaLima(p.creado)} · {usd(p.total)}</p><p>{p.items.map(i => i.nombre).slice(0, 3).join(', ')}{p.items.length > 3 && '…'}</p><div className="botones"><Repetir items={p.items} /><Link className="boton claro" href={`/pedido/${p.token}`}>Ver pedido</Link></div></article>)}
    {locales && !lista.length && <p>Todavía no hay pedidos en este equipo.</p>}
    {!cuenta && <section className="caja-pago"><h2>Ver todos mis pedidos</h2><p>Te enviamos un código al correo de tus compras. No necesitas contraseña.</p>
      <form onSubmit={async e => { e.preventDefault(); setMsj(''); const r = paso === 1 ? await pedirCodigo(correo) : await entrarConCodigo(correo, cod); if (!r.ok) setMsj(r.error); else if (paso === 1) setPaso(2); else router.refresh() }}>
        <label className="campo"><span>Correo</span><input type="email" required autoComplete="email" value={correo} onChange={e => { setCorreo(e.target.value); setPaso(1) }} /></label>
        {paso === 2 && <label className="campo"><span>Código</span><input required inputMode="numeric" autoComplete="one-time-code" value={cod} onChange={e => setCod(e.target.value)} /></label>}
        {msj && <p className="error" role="alert">{msj}</p>}<button className="boton">{paso === 1 ? 'Enviarme el código' : 'Entrar'}</button></form></section>}
  </>
}
