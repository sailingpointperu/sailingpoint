import Link from 'next/link'
import { Suspense } from 'react'
import { tarjeta } from '@/lib/reglas'
import type { Catalogo, Producto } from '@/lib/tipos'
import Listado from './Listado'
export default function PaginaLista({ titulo, lista, cat, chips, migas = [], sinBarco, relevancia, nota }: { titulo: string; lista: Producto[]; cat: Catalogo; chips?: { href: string; nombre: string; activo: boolean }[]; migas?: { href: string; nombre: string }[]; sinBarco?: boolean; relevancia?: boolean; nota?: React.ReactNode }) {
  return <div className="contenedor pagina">
    <nav className="migas" aria-label="Ruta"><Link href="/">Inicio</Link>{migas.map(m => <Link key={m.href} href={m.href}>{m.nombre}</Link>)}</nav>
    <h1>{titulo}</h1>{nota}
    {chips && chips.length > 1 && <div className="chips">{chips.map(c => <Link key={c.href} href={c.href} aria-current={c.activo ? 'page' : undefined}>{c.nombre}</Link>)}</div>}
    <Suspense><Listado key={titulo} lista={lista.map(tarjeta)} barcos={cat.barcos} sinBarco={sinBarco} relevancia={relevancia} /></Suspense>
  </div>
}
