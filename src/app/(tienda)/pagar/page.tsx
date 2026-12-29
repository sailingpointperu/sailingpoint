import Pagar from '@/components/Pagar'
import { getCatalogo } from '@/lib/db'
export const metadata = { title: 'Pagar' }
export default async function P() { const c = await getCatalogo(); return <div className="contenedor pagina"><h1>Pagar</h1><Pagar zonas={c.zonas} tc={c.ajustes.tipo_cambio.venta} prueba={c.ajustes.modo_prueba} /></div> }
