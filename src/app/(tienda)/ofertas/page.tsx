import PaginaLista from '@/components/Pagina'
import { getCatalogo } from '@/lib/db'
export const metadata = { title: 'Ofertas' }
export default async function Pagina() { const cat = await getCatalogo(); return <PaginaLista cat={cat} titulo="Ofertas" lista={cat.productos.filter(p => p.variantes.some(v => v.oferta !== null))} /> }
