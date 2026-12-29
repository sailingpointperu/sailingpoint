import Venta from '@/components/panel/Venta'
import { equipo } from '@/lib/panel'
export const metadata = { title: 'Nuevo pedido' }
export default async function P() { const { db } = await equipo(); const [{ data: z }, { data: a }] = await Promise.all([db.from('zonas_envio').select('*').order('distrito'), db.from('ajustes').select('valor').eq('clave', 'tipo_cambio').single()]); return <><h1>Nuevo pedido</h1><Venta zonas={(z ?? []).map(x => ({ distrito: x.distrito, tarifa: x.tarifa, gratisDesde: x.gratis_desde }))} tc={a?.valor.venta} /></> }
