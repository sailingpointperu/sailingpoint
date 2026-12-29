import Texto from '@/components/Texto'
import datos from '../../../../datos/catalogo.json'
export const metadata = { title: 'Preguntas frecuentes' }
export default function Preguntas() { return <div className="contenedor pagina angosta"><h1>Preguntas frecuentes</h1>{datos.faq.map((f, i) => <details key={i} className="pregunta" open={!i}><summary>{f.pregunta}</summary><Texto t={f.respuesta} /></details>)}</div> }
