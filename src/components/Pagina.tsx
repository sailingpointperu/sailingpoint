import Link from 'next/link'
import { Suspense } from 'react'
import { tarjeta } from '@/lib/reglas'
import type { Catalogo, Producto } from '@/lib/tipos'
import Listado from './Listado'
type Chip = { href: string; nombre: string; activo: boolean }
const Fila = ({ l, clase }: { l: Chip[]; clase: string }) => <div className={clase}>{l.map(c => <Link key={c.href} href={c.href} aria-current={c.activo ? 'page' : undefined}>{c.nombre}</Link>)}</div>
export default function PaginaLista({ titulo, lista, cat, chips, chips2, migas = [], sinBarco, relevancia, nota }: { titulo: string; lista: Producto[]; cat: Catalogo; chips?: Chip[]; chips2?: Chip[]; migas?: { href: string; nombre: string }[]; sinBarco?: boolean; relevancia?: boolean; nota?: React.ReactNode }) {
  return <div className="contenedor pagina">
    <nav className="migas" aria-label="Ruta"><Link href="/">Inicio</Link>{migas.map(m => <Link key={m.href} href={m.href}>{m.nombre}</Link>)}</nav>
    <h1>{titulo}</h1>{nota}
    {chips && chips.length > 1 && <Fila l={chips} clase="chips" />}
    {chips2 && <Fila l={chips2} clase="chips segunda" />}
    <Suspense><Listado key={titulo} lista={lista.map(tarjeta)} barcos={cat.barcos} sinBarco={sinBarco} relevancia={relevancia} /></Suspense>
  </div>
}
