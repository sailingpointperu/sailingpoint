import { fechaLima } from '@/lib/reglas'
import { diaHoja, montoHoja, numeroHoja, PROVEEDOR, type Reclamo } from '@/lib/reclamos'
/** Hoja de Reclamación con el contenido y el orden del Anexo I del reglamento. */
export default function HojaReclamo({ r }: { r: Reclamo }) {
  const f = (t: string, v: React.ReactNode) => <><dt>{t}</dt><dd>{v}</dd></>
  return <article className="hoja-reclamo"><header><div><b>LIBRO DE RECLAMACIONES</b><span>Hoja de Reclamación</span></div><strong>N.º {numeroHoja(r)}</strong></header>
    {r.prueba && <p className="error caja">Hoja de prueba: no es un reclamo real.</p>}
    <dl>{f('Fecha', fechaLima(r.creado, true))}{f('Proveedor', `${PROVEEDOR.razon} · RUC ${PROVEEDOR.ruc}`)}{f('Domicilio', PROVEEDOR.domicilio)}</dl>
    <h2>1. Identificación del consumidor reclamante</h2><dl>{f('Nombre', r.nombre)}{f('Domicilio', r.domicilio)}{f(r.tipo_doc, r.documento)}{f('Teléfono', r.telefono)}{f('Correo', r.correo)}{r.apoderado && f('Padre, madre o representante', `${r.apoderado.nombre} · ${r.apoderado.domicilio} · ${r.apoderado.telefono} · ${r.apoderado.correo}`)}</dl>
    <h2>2. Identificación del bien contratado</h2><dl>{f('Tipo', r.bien === 'producto' ? 'Producto' : 'Servicio')}{f('Monto reclamado', montoHoja(r))}{f('Descripción', r.descripcion)}{r.pedido && f('Pedido o comprobante', r.pedido)}</dl>
    <h2>3. Detalle de la reclamación y pedido del consumidor</h2><dl>{f('Tipo', r.tipo === 'reclamo' ? 'Reclamo' : 'Queja')}{f('Detalle', r.detalle)}{f('Pedido', r.solicitud)}{f('Conformidad', 'El consumidor confirmó en la web que está conforme con lo escrito.')}{f('Respuesta por', r.responder_por === 'carta' ? 'Carta a su domicilio' : 'Correo electrónico')}</dl>
    <h2>4. Observaciones y acciones adoptadas por el proveedor</h2>{r.respondido ? <dl>{f('Fecha de respuesta', diaHoja(r.respondido))}{f('Acciones', r.acciones)}{f('Respuesta', r.respuesta)}</dl> : <p>Pendiente. Responderemos en un plazo no mayor a quince (15) días hábiles.</p>}
    <footer><p><b>Reclamo:</b> disconformidad relacionada a los productos o servicios. <b>Queja:</b> disconformidad no relacionada a los productos o servicios; o malestar o descontento respecto a la atención al público.</p><p>La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante el INDECOPI.</p><p>El proveedor debe dar respuesta al reclamo o queja en un plazo no mayor a quince (15) días hábiles, el cual es improrrogable.</p></footer></article>
}
