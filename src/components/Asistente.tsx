'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { foto, usd, whatsapp as enlace } from '@/lib/reglas'
import type { Tarjeta } from '@/lib/tipos'
import { Chispa, Equis, Wsp } from './iconos'
type M = { rol: 'cliente' | 'asistente'; texto: string; productos?: Tarjeta[]; whatsapp?: string; fuentes?: { titulo: string; url: string; citada: boolean }[] }
/** Algunos PDF traen un título inútil (por ejemplo «23»): ahí se muestra el nombre del archivo. */
const nombreFuente = (f: { titulo: string; url: string }) => { const u = new URL(f.url), t = /[a-záéíóúñ]{3}/i.test(f.titulo) ? f.titulo : (u.pathname.split('/').pop() ?? '').replace(/\.\w+$/, '').replace(/[-_]+/g, ' '); return `${t.slice(0, 80)} (${u.hostname.replace(/^www\./, '')})`.trim() }
/** La palabra WhatsApp del texto abre el chat con el mensaje ya escrito. */
const conWsp = (t: string, href: string) => t.split(/(whatsapp)/i).map((x, i) => i % 2 ? <a key={i} className="enlace-wsp" href={href} target="_blank" rel="noreferrer"><Wsp t={15} />WhatsApp</a> : x)
const IDEAS = ['¿Qué chaleco me recomiendas para Optimist?', 'Busco una escota para ILCA', '¿Cuánto cuesta el envío a Miraflores?']
export default function Asistente({ whatsapp }: { whatsapp: string }) {
  const [abierto, setAbierto] = useState(false), [ms, setMs] = useState<M[]>([]), [t, setT] = useState(''), [espera, setEspera] = useState(false), fin = useRef<HTMLDivElement>(null), campo = useRef<HTMLInputElement>(null), consulta = useRef<string | undefined>(undefined)
  useEffect(() => { fin.current?.scrollIntoView({ block: 'nearest' }) }, [ms, espera]); useEffect(() => { if (abierto) campo.current?.focus() }, [abierto])
  const enviar = async (texto: string) => { if (!texto.trim() || espera) return
    const n: M[] = [...ms, { rol: 'cliente', texto: texto.trim() }]; setMs(n); setT(''); setEspera(true)
    const r = await fetch('/api/asistente', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mensajes: n.map(({ rol, texto }) => ({ rol, texto })), pagina: location.pathname.match(/^\/producto\/([^/]+)/)?.[1], consulta: consulta.current }) }).then(x => x.ok ? x.json() : null).catch(() => null)
    if (r?.consulta) consulta.current = r.consulta
    setMs([...n, r ? { rol: 'asistente', ...r } : { rol: 'asistente', texto: 'No pude responder. Inténtalo otra vez o escríbenos por WhatsApp.', whatsapp: texto }]); setEspera(false) }
  if (!abierto) return <button className="flotante asis" onClick={() => setAbierto(true)}><Chispa /> <span>¿Te ayudo?</span></button>
  return <section className="chat" role="dialog" aria-label="Asistente de Sailing Point" onKeyDown={e => { if (e.key === 'Escape') setAbierto(false) }}>
    <header><b>Asistente Sailing Point</b><button aria-label="Cerrar asistente" onClick={() => setAbierto(false)}><Equis /></button></header>
    <div className="charla" aria-live="polite">
      {!ms.length && <><p className="burbuja">Hola. Dime qué barco navegas o qué pieza buscas.</p>{IDEAS.map(i => <button key={i} className="idea" onClick={() => enviar(i)}>{i}</button>)}</>}
      {ms.map((m, i) => <div key={i} className={m.rol}><p className="burbuja">{m.rol === 'asistente' ? conWsp(m.texto, enlace(whatsapp, m.whatsapp || ms[i - 1]?.texto || 'Hola, tengo una consulta.')) : m.texto}</p>{m.whatsapp && <a className="boton verde" href={enlace(whatsapp, m.whatsapp)} target="_blank" rel="noreferrer"><Wsp t={20} /> Escribir por WhatsApp</a>}{!!m.fuentes?.length && <p className="fuentes">{m.fuentes[0].citada ? 'Fuente: ' : 'Sitios consultados: '}{m.fuentes.map((f, k) => <span key={f.url}>{k > 0 && ' · '}<a href={f.url} target="_blank" rel="noreferrer nofollow">{nombreFuente(f)}</a></span>)}</p>}{!!m.productos?.length && <p className="te-dejo">Te dejo sugerencias</p>}{m.productos?.map(p => <Link key={p.id} href={`/producto/${p.slug}`} className="sugerido" onClick={() => { if (innerWidth < 700) setAbierto(false) }}><img src={foto(p.imagen, true)} alt="" width="52" height="52" /><span>{p.nombre}</span><b>{p.cotizar || p.desde === null ? 'Cotizar' : p.hay ? usd(p.desde) : 'Agotado'}</b></Link>)}</div>)}
      {espera && <p className="burbuja pensando">Buscando…</p>}<div ref={fin} /></div>
    <form onSubmit={e => { e.preventDefault(); enviar(t) }}><input ref={campo} value={t} onChange={e => setT(e.target.value)} maxLength={600} placeholder="Escribe tu consulta" aria-label="Tu consulta" /><button className="boton" disabled={espera || !t.trim()}>Enviar</button></form>
    <small>Puede equivocarse. Si hace falta, el equipo lee esta charla para ayudarte. No compartas datos de tarjeta.</small></section>
}
