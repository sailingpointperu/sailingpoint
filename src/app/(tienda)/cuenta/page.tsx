import Cuenta from '@/components/Cuenta'
import { miCuenta } from '@/lib/acciones'
export const metadata = { title: 'Mis pedidos' }
export const dynamic = 'force-dynamic'
export default async function P() { return <div className="contenedor pagina angosta"><h1>Mis pedidos</h1><Cuenta cuenta={await miCuenta()} /></div> }
