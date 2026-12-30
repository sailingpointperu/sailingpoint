import { Formulario } from '@/components/panel/Accion'
import EnCamino from '@/components/panel/EnCamino'
import ElegirCliente from '@/components/panel/ElegirCliente'
import { camposOrden, enCamino, equipo, varianteDe } from '@/lib/panel'
export const metadata = { title: 'Nueva orden' }
export default async function P() { const { db } = await equipo(), { unidades } = await enCamino(db); return <><h1>Nueva orden a pedido</h1><p>Una orden por proveedor. Si el cliente pide de dos marcas, crea dos.</p><section className="caja"><ElegirCliente campos={{ cliente: 'nombre', whatsapp: 'telefono', correo: 'correo' }} /><EnCamino libres={unidades.filter(u => u.estado === 'libre').map(u => ({ id: u.id, producto: u.producto, variante: varianteDe(u), codigo: u.codigo, pedido: u.pedido, cantidad: Number(u.cantidad) }))} /><Formulario fn="equipo_orden" fijos={{ p_codigo: null }} caja="p" ir="/panel/ordenes/" campos={camposOrden()} boton="Crear orden" /></section></> }
