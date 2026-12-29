import { usd } from '@/lib/reglas'
/** Paleta validada para daltonismo, siempre en este orden. */
export const COLOR = { azul: '#257de0', naranja: '#f47230', verde: '#00b894', amarillo: '#f2a600', rosa: '#ee7fac', bosque: '#008a17', violeta: '#6a4ce2', rojo: '#ec4647' }
export type F = 'usd' | 'n' | 'pct'
export const fmt = (v: number, f: F) => f === 'usd' ? usd(v) : f === 'pct' ? (v * 100).toFixed(1) + '%' : v.toLocaleString('en-US', { maximumFractionDigits: 1 })
const corto = (v: number, f: F) => f === 'pct' ? Math.round(v * 100) + '%' : Math.abs(v) >= 1000 ? (v / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 }) + 'k' : v.toLocaleString('en-US', { maximumFractionDigits: 1 })
const paso = (r: number) => { const p = 10 ** Math.floor(Math.log10(r || 1)), x = r / p; return (x <= 1.5 ? .5 : x <= 3 ? 1 : x <= 7 ? 2 : 5) * p }
export const MES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic']
/** Columnas por mes o por día, con una o más series en la misma escala. */
export function Columnas({ titulo, datos, series, f = 'usd', nota }: { titulo: string; datos: { e: string; v: (number | null)[]; d?: string }[]; series: { n: string; c: string }[]; f?: F; nota?: string }) {
  const t = datos.flatMap(d => d.v).filter((x): x is number => x !== null); if (!t.some(Boolean)) return <section className="caja graf"><h2>{titulo}</h2><p className="nada">Sin datos en estas fechas.</p></section>
  const s = paso(Math.max(...t, 0) - Math.min(...t, 0)), max = Math.ceil(Math.max(...t, 0) / s) * s, min = Math.floor(Math.min(...t, 0) / s) * s, y = (v: number) => (v - min) / (max - min) * 100, li: number[] = []; for (let k = min; k <= max + s / 2; k += s) li.push(k)
  const cada = Math.ceil(datos.length / 12)
  return <section className="caja graf"><h2>{titulo}</h2>{series.length > 1 && <p className="leyenda">{series.map(x => <span key={x.n}><i style={{ background: x.c }} />{x.n}</span>)}</p>}
    <div className="lienzo" role="img" aria-label={`${titulo}. Los valores están en la tabla.`}>{li.map(k => <div key={k} className={'guia' + (Math.abs(k) < s / 1e6 ? ' cero' : '')} style={{ bottom: `${y(k)}%` }}><span>{corto(k, f)}</span></div>)}
      <div className="cols">{datos.map((d, i) => <div className="col" key={i}>{d.v.map((v, k) => v === null || !v ? <b key={k} className="vacia" /> : <b key={k} className={v < 0 ? 'neg' : ''} style={{ background: series[k].c, height: `${Math.abs(v) / (max - min) * 100}%`, bottom: `${y(Math.min(v, 0))}%` }} />)}
        <div className="dato"><strong>{d.e}</strong>{d.v.map((v, k) => <span key={k}><i style={{ background: series[k].c }} />{series.length > 1 && series[k].n + ': '}{v === null ? 'sin dato' : fmt(v, f)}</span>)}{d.d && <span>{d.d}</span>}</div></div>)}</div></div>
    <div className="ejes">{datos.map((d, i) => <span key={i}>{i % cada === 0 ? d.e : ''}</span>)}</div>{nota && <p className="nota-graf">{nota}</p>}
    <details><summary>Ver tabla</summary><table><thead><tr><th></th>{series.map(x => <th key={x.n} className="n">{x.n}</th>)}</tr></thead><tbody>{datos.map((d, i) => <tr key={i}><td>{d.e}</td>{d.v.map((v, k) => <td key={k} className="n">{v === null ? '—' : fmt(v, f)}</td>)}</tr>)}</tbody></table></details></section>
}
/** Barras horizontales: comparar nombres largos. */
export function Barras({ titulo, datos, c = COLOR.azul, f = 'usd', u, nota }: { titulo: string; datos: { n: string; v: number; u?: number; h?: string }[]; c?: string; f?: F; u?: string; nota?: string }) {
  const m = Math.max(...datos.map(d => d.v), 0) || 1
  return <section className="caja graf"><h2>{titulo}</h2>{datos.length ? <ul className="barras">{datos.map(d => <li key={d.n} title={`${d.n}: ${fmt(d.v, f)}`}><span>{d.h ? <a href={d.h}>{d.n}</a> : d.n}</span><strong>{fmt(d.v, f)}{u && d.u !== undefined && <small>{d.u.toLocaleString('en-US')} {u}</small>}</strong><i><b style={{ width: `${Math.max(d.v, 0) / m * 100}%`, background: c }} /></i></li>)}</ul> : <p className="nada">Sin datos en estas fechas.</p>}{nota && <p className="nota-graf">{nota}</p>}</section>
}
/** Partes de un total: hasta 4 grupos. */
export function Partes({ titulo, datos, u = 'pedidos' }: { titulo: string; datos: { n: string; v: number; u: number; c: string }[]; u?: string }) {
  const t = datos.reduce((s, d) => s + d.v, 0)
  return <section className="caja graf"><h2>{titulo}</h2>{t ? <><div className="partes">{datos.filter(d => d.v > 0).map(d => <b key={d.n} style={{ flexGrow: d.v, background: d.c }} title={`${d.n}: ${usd(d.v)}`} />)}</div><ul className="grupos">{datos.map(d => <li key={d.n}><i style={{ background: d.c }} /><span>{d.n}<small>{d.u} {u}</small></span><strong>{(d.v / t * 100).toFixed(0)}%<small>{usd(d.v)}</small></strong></li>)}</ul></> : <p className="nada">Sin datos en estas fechas.</p>}</section>
}
export function Cifra({ t, v, f = 'usd', antes, contra, ayuda }: { t: string; v: number; f?: F; antes?: number; contra?: string; ayuda?: string }) {
  const d = antes ? v / antes - 1 : null
  return <div className="kpi"><span>{t}</span><b>{fmt(v, f)}</b>{d !== null ? <small className={d >= 0 ? 'sube' : 'baja'}>{d >= 0 ? '▲' : '▼'} {Math.abs(d * 100).toFixed(0)}% <em>{contra}</em></small> : <small><em>{ayuda ?? contra ?? 'Sin comparación'}</em></small>}</div>
}
