import { TarjetaBarco } from '@/components/Buscar'
import { getCatalogo } from '@/lib/db'
export const metadata = { title: 'Búsqueda por barco', alternates: { canonical: '/barco' } }
export default async function Barcos() { const cat = await getCatalogo(); return <div className="contenedor pagina"><h1>Búsqueda por barco</h1><div className="rejilla-barcos">{cat.barcos.map(b => <TarjetaBarco key={b.slug} b={b} />)}</div></div> }
