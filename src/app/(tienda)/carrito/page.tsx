import Carrito from '@/components/Carrito'
import { getCatalogo } from '@/lib/db'
export const metadata = { title: 'Carrito' }
export default async function P() { const c = await getCatalogo(); return <div className="contenedor pagina"><h1>Carrito</h1><Carrito tc={c.ajustes.tipo_cambio.venta} /></div> }
