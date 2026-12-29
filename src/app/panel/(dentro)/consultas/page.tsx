import Link from 'next/link'
import Accion, { Formulario } from '@/components/panel/Accion'
import { equipo } from '@/lib/panel'
import { fechaLima } from '@/lib/reglas'
export const metadata = { title: 'Consultas' }
const MOTIVO: Record<string, string> = { dato: 'Dato por confirmar', reclamo: 'Reclamo', bote: 'Botes', pedido_especial: 'Pedido especial', compra_grande: 'Compra grande', otro: 'Otro' }
/** Enlace para responder: correo o WhatsApp. Los celulares peruanos se escriben con 9 dígitos. */
const responder = (c: string) => { if (c.includes('@')) return `mailto:${c.match(/[^\s<>,;]+@[^\s<>,;]+/)?.[0] ?? ''}`; const n = c.replace(/\D/g, ''); return n.length === 9 ? `https://wa.me/51${n}` : n.length > 9 && n.length < 16 ? `https://wa.me/${n}` : null }
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const ya = (await searchParams).ver === 'atendidas', { db } = await equipo(), { data } = await db.from('consultas').select('*,saberes(id,activo)').eq('atendida', ya).order('actualizado', { ascending: false }).limit(200), l = (data ?? []) as any[]
  return <><h1>Consultas</h1><p>Lo que el asistente de la web no pudo confirmar y dejó para el equipo.</p>
    <div className="tabs" style={{ marginBottom: 12 }}><Link href="/panel/consultas" aria-current={!ya ? 'page' : undefined}>Por responder</Link><Link href="/panel/consultas?ver=atendidas" aria-current={ya ? 'page' : undefined}>Atendidas</Link></div>
    {l.map(c => { const h = c.contacto ? responder(c.contacto) : null; return <section className="caja" key={c.id}><h2>{MOTIVO[c.motivo] ?? 'Otro'}</h2><p>{c.resumen}</p>
      <dl className="datos"><dt>Cliente</dt><dd>{c.nombre || 'Sin nombre'}</dd><dt>Contacto</dt><dd>{c.contacto ? h ? <a href={h} target="_blank" rel="noreferrer">{c.contacto}</a> : c.contacto : 'No lo dejó'}</dd><dt>Recibida</dt><dd>{fechaLima(c.creado, true)}</dd>{c.pagina && <><dt>Estaba viendo</dt><dd><Link href={`/producto/${c.pagina}`} target="_blank">{c.pagina}</Link></dd></>}</dl>
      <details><summary>Ver la charla</summary>{(c.charla as { rol: string; texto: string }[]).map((m, i) => <p key={i}><b>{m.rol === 'cliente' ? 'Cliente' : 'Asistente'}:</b> {m.texto}</p>)}</details>
      <Formulario tabla="consultas" id={c.id} campos={[{ k: 'nota', t: 'Nota (solo equipo)', tipo: 'area', v: c.nota }]} boton="Guardar nota" />
      {c.saberes.length ? <p className="bien">El asistente {c.saberes.some((s: any) => s.activo) ? 'ya usa' : 'tiene apagada'} la respuesta a esta consulta. <Link href="/panel/asistente">Ver</Link></p> : <details><summary>Enseñar la respuesta al asistente</summary><p>Escríbela de forma general, sin nombres, costos ni códigos. Al aprobarla la usará con todos los clientes. No se envía a quien preguntó.</p><Formulario tabla="saberes" fijos={{ tipo: 'respuesta', consulta_id: c.id, activo: true }} campos={[{ k: 'pregunta', t: 'Pregunta', tipo: 'area', v: c.resumen, req: true }, { k: 'respuesta', t: 'Respuesta correcta', tipo: 'area', req: true }]} boton="Aprobar para el asistente" alGuardar="Aprobada" /></details>}
      <Accion orden={{ tabla: 'consultas', id: c.id, valores: { atendida: !ya } }}>{ya ? 'Volver a abrir' : 'Marcar atendida'}</Accion></section> })}
    {!l.length && <p className="nada">{ya ? 'Todavía no hay consultas atendidas.' : 'No hay consultas por responder.'}</p>}</>
}
