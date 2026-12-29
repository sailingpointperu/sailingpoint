import Link from 'next/link'
import { getCatalogo } from '@/lib/db'
import { foto } from '@/lib/reglas'
export const metadata = { title: 'Busca por barco' }
export default async function Barcos() { const cat = await getCatalogo()
  return <div className="contenedor pagina"><h1>¿Qué navegas?</h1><div className="categorias">{cat.barcos.map(b => { const l = cat.productos.filter(p => p.barcos.includes(b.slug)); return <Link key={b.slug} href={`/barco/${b.slug}`}><img src={foto((l.find(p => p.categoria === 'botes') ?? l.find(p => p.variantes.some(v => v.hay)) ?? l[0])?.imagenes[0], true)} alt="" /><span>{b.nombre}<small>{l.length} productos</small></span></Link> })}</div></div> }
