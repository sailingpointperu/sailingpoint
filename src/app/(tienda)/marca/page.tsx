import { TarjetaMarca } from '@/components/Buscar'
import { getCatalogo } from '@/lib/db'
import { marcasDe } from '@/lib/marcas'
export const metadata = { title: 'Búsqueda por marca', alternates: { canonical: '/marca' } }
export default async function Marcas() { const cat = await getCatalogo(); return <div className="contenedor pagina"><h1>Búsqueda por marca</h1><div className="rejilla-marcas">{marcasDe(cat.productos).map(m => <TarjetaMarca key={m.slug} m={m} />)}</div></div> }
