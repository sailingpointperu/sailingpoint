import Link from 'next/link'
import { notFound } from 'next/navigation'
import Accion, { Formulario } from '@/components/panel/Accion'
import { equipo } from '@/lib/panel'
import { ESTADOS, fechaLima, foto, MEDIOS, soles, usd, whatsapp } from '@/lib/reglas'
export default async function P({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, { db } = await equipo(); if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const { data } = await db.from('pedidos').select('*,pedido_items(*,variantes(inventario(codigo,stock))),pedido_eventos(*),pagos(*),comprobantes(*)').eq('id', id).maybeSingle(); if (!data) notFound(); const o = data as any
  const est = (e: string) => ({ fn: 'equipo_estado' as const, args: { p_pedido: id, p_estado: e } }), cel = o.celular.replace(/\D/g, '')
  return <><p><Link href="/panel/pedidos">← Pedidos</Link></p><div className="cab"><h1>SPW-{o.numero} <span className={'estado ' + o.estado}>{ESTADOS[o.estado as keyof typeof ESTADOS]}</span></h1><div className="botones">
    {o.estado === 'pendiente' && !o.stock_descontado && <Accion orden={{ fn: 'equipo_separar', args: { p_pedido: id } }}>Separar stock</Accion>}
    {o.estado === 'pagado' && <Accion clase="b azul" orden={est('en_ruta')}>{o.entrega.tipo === 'recojo' ? 'Listo para recoger' : 'Marcar en ruta'}</Accion>}{(o.estado === 'pagado' || o.estado === 'en_ruta') && <Accion orden={est('entregado')}>Marcar entregado</Accion>}
    {o.estado !== 'cancelado' && <Accion clase="b rojo" orden={est('cancelado')} confirma={`¿Cancelar SPW-${o.numero}? ${o.stock_descontado ? 'El stock vuelve al inventario. ' : ''}No se puede reabrir.`}>Cancelar pedido</Accion>}</div></div>
    {o.alerta_stock && <p className="aviso-rojo">Este pedido está pagado, pero no alcanza el stock. Coordina con el cliente: esperar, cambiar o devolver.</p>}
    <div className="dos ancha"><div>
      <section className="caja"><h2>Productos</h2><table><tbody>{o.pedido_items.map((i: any) => <tr key={i.id}><td><img src={foto(i.imagen, true)} alt="" width="48" height="48" /></td><td>{i.producto_id ? <Link href={`/panel/productos/${i.producto_id}`}>{i.nombre}</Link> : i.nombre}<small>{i.detalle} {i.variantes?.inventario?.codigo}</small></td><td className="n">{i.cantidad} × {usd(i.precio)}</td><td className="n">{usd(i.precio * i.cantidad)}</td></tr>)}</tbody></table>
        <dl className="cuentas"><dt>Subtotal</dt><dd>{usd(o.subtotal)}</dd><dt>Envío</dt><dd>{o.envio === null ? 'Por definir' : usd(o.envio)}</dd>{o.descuento > 0 && <><dt>Descuento {o.cupon}</dt><dd>−{usd(o.descuento)}</dd></>}<dt><b>Total</b></dt><dd><b>{usd(o.total)}</b><small>{soles(o.total, o.tipo_cambio)} · T.C. {o.tipo_cambio}</small></dd></dl>
        {o.estado === 'pendiente' && o.entrega.tipo === 'envio' && <Formulario fn="equipo_envio" fijos={{ p_pedido: id }} campos={[{ k: 'p_monto', t: 'Costo de envío US$', tipo: 'number', v: o.envio, req: true }]} boton="Cambiar envío" />}</section>
      {o.estado === 'pendiente' && <section className="caja"><h2>Registrar pago</h2><p>{MEDIOS[o.medio_pago]} · {usd(o.total)}. Al registrarlo se descuenta el stock y el pedido pasa a Pagado.</p><Formulario fn="equipo_estado" fijos={{ p_pedido: id, p_estado: 'pagado' }} campos={[{ k: 'p_referencia', t: 'N.º de operación (opcional)' }]} boton="Marcar como pagado" /></section>}
      {o.pagos.length > 0 && <section className="caja"><h2>Pagos</h2>{o.pagos.map((g: any) => <p key={g.id}>{fechaLima(g.creado, true)} · {g.pasarela} {g.referencia} · {usd(g.monto)} · {g.estado}</p>)}</section>}
      <section className="caja"><h2>Historial</h2><ul className="historial">{o.pedido_eventos.sort((a: any, b: any) => b.id - a.id).map((e: any) => <li key={e.id}><span>{fechaLima(e.creado, true)}</span> {e.texto}{e.usuario && <small>{e.usuario}</small>}</li>)}</ul></section></div>
    <div><section className="caja"><h2>Cliente</h2><p><b>{o.nombre}</b><br />{o.correo}<br />{o.celular}</p><a className="b" target="_blank" rel="noreferrer" href={whatsapp(cel.length === 9 ? '51' + cel : cel, `Hola ${o.nombre.split(' ')[0]}, te escribimos de Sailing Point por tu pedido SPW-${o.numero}.`)}>Abrir WhatsApp</a></section>
      <section className="caja"><h2>Entrega</h2><p>{o.entrega.tipo === 'recojo' ? 'Recojo en Surco' : <>{o.entrega.distrito}<br />{o.entrega.direccion}<br />{o.entrega.referencia}</>}</p>{o.nota && <p>Nota del cliente: {o.nota}</p>}</section>
      <section className="caja"><h2>Comprobante</h2><p>{o.comprobante.tipo === 'factura' ? 'Factura' : 'Boleta'}<br />{o.comprobante.documento} {o.comprobante.numero}<br />{o.comprobante.razon}</p>{o.comprobantes.map((c: any) => <p key={c.id}>{c.tipo}: {c.estado === 'prueba' ? 'prueba, no emitido' : c.estado} {c.serie} {c.numero}</p>)}</section>
      <section className="caja"><h2>Notas internas</h2><Formulario tabla="pedidos" id={id} campos={[{ k: 'orden_sp', t: 'Orden SP', v: o.orden_sp }, { k: 'cotizacion_ct', t: 'Cotización CT', v: o.cotizacion_ct }, { k: 'nota_interna', t: 'Nota (solo equipo)', tipo: 'area', v: o.nota_interna }]} /></section>
      <a href={`/pedido/${o.token}`} target="_blank">Ver como cliente ↗</a></div></div></>
}
