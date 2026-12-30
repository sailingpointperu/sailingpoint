import type { ReactNode } from 'react'
const URLS = /(https?:\/\/[^\s)]+)/
/** Muestra los textos migrados: párrafos, listas, títulos y negritas. Nunca interpreta HTML. */
const linea = (t: string): ReactNode[] => t.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(\/[^)\s]*\)|https?:\/\/[^\s)]+)/).map((x, i) => { const e = x.match(/^\[([^\]]+)\]\((\/(?!\/)[^)]*)\)$/); if (e) return <a key={i} href={e[2]}>{e[1]}</a>; return x.startsWith('**') ? <b key={i}>{x.slice(2, -2)}</b> : URLS.test(x) ? <a key={i} href={x} target="_blank" rel="noreferrer">{x.length > 60 ? 'Ver enlace' : x}</a> : x.replace(/(^|\s)\*(\S[^*]*)\*/g, '$1$2') })
export default function Texto({ t }: { t: string }) {
  const out: ReactNode[] = []; let items: { t: string; n: boolean }[] = []
  const cerrar = () => { if (items.length) { const L = items[0].n ? 'ol' : 'ul'; out.push(<L key={out.length}>{items.map((x, i) => <li key={i}>{linea(x.t)}</li>)}</L>); items = [] } }
  for (const cruda of t.replace(/\t/g, ' ').split('\n')) { const s = cruda.trim(); if (!s || s === '---') { continue }
    const v = s.match(/^[-•*]\s+(.*)/), n = s.match(/^\d+[.)]\s+(.*)/), h = s.match(/^#{1,6}\s+(.*)/)
    if (v || n) { if (items.length && items[0].n !== !!n) cerrar(); items.push({ t: (v ?? n)![1], n: !!n }); continue }
    cerrar(); out.push(h ? <h3 key={out.length}>{linea(h[1])}</h3> : <p key={out.length}>{linea(s)}</p>) }
  cerrar(); return <div className="texto">{out}</div>
}
