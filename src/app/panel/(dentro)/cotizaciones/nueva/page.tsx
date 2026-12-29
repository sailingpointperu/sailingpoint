import Cotizador from '@/components/panel/Cotizador'
import { equipo } from '@/lib/panel'
export const metadata = { title: 'Nueva cotización' }
export default async function P() { const { yo } = await equipo(); return <><h1>Nueva cotización</h1><Cotizador admin={yo.rol === 'admin'} /></> }
