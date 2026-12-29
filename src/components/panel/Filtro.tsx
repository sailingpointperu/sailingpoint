import Link from 'next/link'
/** Buscador y pestañas por dirección web: se pueden guardar y compartir. */
export default function Filtro({ base, q, pestañas, actual, nombre = 'estado', texto = 'Buscar' }: { base: string; q: string; pestañas?: [string, string][]; actual?: string; nombre?: string; texto?: string }) {
  return <div className="filtro">{pestañas && <div className="tabs">{pestañas.map(([v, t]) => <Link key={v} href={`${base}?${new URLSearchParams({ ...(v ? { [nombre]: v } : {}), ...(q ? { q } : {}) })}`} aria-current={(actual ?? '') === v ? 'page' : undefined}>{t}</Link>)}</div>}
    <form action={base}>{actual && <input type="hidden" name={nombre} value={actual} />}<input name="q" defaultValue={q} placeholder={texto} aria-label={texto} /><button className="b">Buscar</button></form></div>
}
export function Paginas({ base, p, hay, sp }: { base: string; p: number; hay: boolean; sp: Record<string, string> }) { const l = (n: number) => `${base}?${new URLSearchParams({ ...sp, p: String(n) })}`; return p > 1 || hay ? <div className="paginas">{p > 1 && <Link className="b" href={l(p - 1)}>Anterior</Link>}<span>Página {p}</span>{hay && <Link className="b" href={l(p + 1)}>Siguiente</Link>}</div> : null }
