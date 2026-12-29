import Accion, { Formulario } from '@/components/panel/Accion'
import Ajuste from '@/components/panel/Ajuste'
import { equipo } from '@/lib/panel'
import { fechaLima } from '@/lib/reglas'
export const metadata = { title: 'Asistente' }
export default async function P() {
  const { db, yo } = await equipo(), [{ data: s }, { data: a }, { data: e }, { data: fr }] = await Promise.all([db.from('saberes').select('*').order('id', { ascending: false }).limit(500), db.from('ajustes').select('valor').eq('clave', 'asistente_sitios').maybeSingle(), db.from('equipo').select('user_id,nombre'), db.rpc('saberes_frenados')])
  const quien = new Map((e ?? []).map(x => [x.user_id, x.nombre])), freno = new Map<number, string>((fr ?? []).map((x: any) => [x.id, x.motivo])), l = (s ?? []) as any[]
  const Item = ({ x }: { x: any }) => <details><summary>{x.pregunta} <b>{freno.has(x.id) ? '· frenada' : x.activo ? '· en uso' : '· sin aprobar'}</b></summary>
    {freno.has(x.id) && <p className="error">No la usa. {freno.get(x.id)}</p>}
    <Formulario key={x.actualizado} tabla="saberes" id={x.id} campos={[{ k: 'pregunta', t: x.tipo === 'pagina' ? 'Título' : 'Pregunta', v: x.pregunta, req: true }, { k: 'respuesta', t: x.tipo === 'pagina' ? 'Contenido' : 'Respuesta', tipo: 'area', v: x.respuesta, req: true }]} boton="Guardar cambios" />
    {x.aprobado_en && <p>Aprobada {quien.has(x.aprobado_por) ? `por ${quien.get(x.aprobado_por)} ` : ''}el {fechaLima(x.aprobado_en, true)}</p>}
    <Accion orden={{ tabla: 'saberes', id: x.id, valores: { activo: !x.activo } }}>{x.activo ? 'Dejar de usar' : 'Aprobar'}</Accion></details>
  return <><h1>Asistente</h1><p>Aquí decides qué aprende el asistente de la web. Solo usa lo que está «en uso».</p>
    <section className="caja"><h2>Información para clientes</h2><p>Viene de la página «asistente-clientes» de la wiki. Si la cambian allí, hay que traer el texto nuevo aquí.</p>{l.filter(x => x.tipo === 'pagina').map(x => <Item key={x.id} x={x} />)}{!l.some(x => x.tipo === 'pagina') && <p>Todavía no se ha cargado.</p>}</section>
    <section className="caja"><h2>Respuestas aprobadas</h2>{l.filter(x => x.tipo === 'respuesta').map(x => <Item key={x.id} x={x} />)}{!l.some(x => x.tipo === 'respuesta') && <p>Todavía no hay. Se aprueban desde Consultas o aquí abajo.</p>}
      <h3>Agregar una</h3><Formulario tabla="saberes" fijos={{ tipo: 'respuesta', activo: true }} campos={[{ k: 'pregunta', t: 'Pregunta', req: true }, { k: 'respuesta', t: 'Respuesta', tipo: 'area', req: true }]} boton="Aprobar" alGuardar="Aprobada" /></section>
    <section className="caja"><h2>Sitios donde puede buscar</h2>{yo.rol === 'admin' ? <Ajuste clave="asistente_sitios" t="Sitios separados por comas. Vacío: no busca en internet" v={a?.valor} /> : <p>{String(a?.valor ?? '')}</p>}<p>Al responder muestra el enlace de la página que usó.</p></section>
    <section className="caja"><h2>Lo que nunca usa</h2><p>No puede leer costos, márgenes, códigos ni datos de clientes. Además, se rechaza un texto que los mencione. El filtro no detecta todo: revisa cada respuesta antes de aprobarla.</p></section></>
}
