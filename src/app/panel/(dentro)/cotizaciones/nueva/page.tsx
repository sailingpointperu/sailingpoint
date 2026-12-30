import { notFound } from 'next/navigation'
import { lineasDe } from '@/app/panel/acciones'
import Cotizador, { type Inicial } from '@/components/panel/Cotizador'
import { equipo } from '@/lib/panel'
import { fechaLima } from '@/lib/reglas'
export const metadata = { title: 'Nueva cotización' }
export default async function P({ searchParams }: { searchParams: Promise<{ solicitud?: string }> }) {
  const { solicitud } = await searchParams, { db, yo } = await equipo(); let ini: Inicial | undefined, s: any = null, varias = false
  if (solicitud) { if (!/^\d{1,12}$/.test(solicitud)) notFound(); s = (await db.from('solicitudes').select('*').eq('id', solicitud).maybeSingle()).data; if (!s) notFound()
    const l = s.producto_id ? await lineasDe(s.producto_id, s.detalle) : [], uno = l.length === 1 ? l[0] : null; varias = l.length > 1
    ini = { id: s.id, nombre: s.nombre, correo: s.correo, celular: s.celular, lineas: [uno ? { lista_id: uno.id, producto: uno.producto, cantidad: s.cantidad, precio: uno.precio ?? 0, desc: 0, entrega: (uno.stock ?? 0) >= s.cantidad && !/a pedido/i.test(uno.tipo) ? 'Stock' : 'A pedido', costo: uno.costo, stock: uno.stock } : { lista_id: null, producto: s.producto + (s.detalle ? ` (${s.detalle})` : ''), cantidad: s.cantidad, precio: 0, desc: 0, entrega: 'A pedido', costo: null, stock: null }] } }
  return <><h1>Nueva cotización</h1>{s && <section className="caja"><h2>Pedida desde la web el {fechaLima(s.creado, true)}</h2><p><b>{s.cantidad} × {s.producto}</b>{s.detalle && ` · ${s.detalle}`}</p>{s.mensaje && <p className="multi">«{s.mensaje}»</p>}{s.cotizacion && <p className="error">Ya se armó la {s.cotizacion} para esta solicitud.</p>}{varias && <p className="aviso-azul">El cotizador tiene varias opciones de este producto. Búscalo abajo, elige la correcta y quita la línea sin precio.</p>}</section>}<Cotizador admin={yo.rol === 'admin'} ini={ini} /></>
}
