import { Formulario } from '@/components/panel/Accion'
import ElegirCliente from '@/components/panel/ElegirCliente'
import { camposOrden, equipo } from '@/lib/panel'
export const metadata = { title: 'Nueva orden' }
export default async function P() { await equipo(); return <><h1>Nueva orden a pedido</h1><p>Una orden por proveedor. Si el cliente pide de dos marcas, crea dos.</p><section className="caja"><ElegirCliente campos={{ cliente: 'nombre', whatsapp: 'telefono', correo: 'correo' }} /><Formulario fn="equipo_orden" fijos={{ p_codigo: null }} caja="p" ir="/panel/ordenes/" campos={camposOrden()} boton="Crear orden" /></section></> }
