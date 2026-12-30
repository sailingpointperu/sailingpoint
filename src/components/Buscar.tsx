import Link from 'next/link'
import type { Marca } from '@/lib/marcas'
import { foto } from '@/lib/reglas'
export const TarjetaBarco = ({ b }: { b: { slug: string; nombre: string; imagen: string | null } }) => <Link href={`/barco/${b.slug}`} className="tarjeta-barco">{b.imagen && <img src={foto(b.imagen)} alt="" loading="lazy" />}<span>{b.nombre}</span></Link>
export const TarjetaMarca = ({ m }: { m: Marca }) => <Link href={`/marca/${m.slug}`} className="tarjeta-marca">{m.logo ? <img src={m.logo} alt={m.nombre} loading="lazy" /> : <b>{m.nombre}</b>}<small>{m.n} {m.n === 1 ? 'producto' : 'productos'}</small></Link>
