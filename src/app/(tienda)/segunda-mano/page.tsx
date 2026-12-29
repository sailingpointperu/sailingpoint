import PaginaLista from '@/components/Pagina'
import { getCatalogo } from '@/lib/db'
export const metadata = { title: 'Segunda mano' }
export default async function Pagina() { const cat = await getCatalogo(); return <PaginaLista cat={cat} titulo="Segunda mano" lista={cat.productos.filter(p => p.segunda)} /> }
