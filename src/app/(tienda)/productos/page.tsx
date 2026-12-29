import PaginaLista from '@/components/Pagina'
import { getCatalogo } from '@/lib/db'
export const metadata = { title: 'Todos los productos' }
export default async function Pagina() { const cat = await getCatalogo(); return <PaginaLista cat={cat} titulo="Todos los productos" lista={cat.productos} /> }
