import { TarjetaBarco } from '@/components/Buscar'
import { CREDITOS } from '@/lib/creditos'
import { getCatalogo } from '@/lib/db'
export const metadata = { title: '¿Qué deporte de mar practicas?', alternates: { canonical: '/barco' } }
export default async function Barcos() {
  const cat = await getCatalogo(), cs = cat.barcos.filter(b => b.imagen && CREDITOS[b.imagen]).map(b => ({ ...CREDITOS[b.imagen!], nombre: b.nombre }))
  return <div className="contenedor pagina"><h1>¿Qué deporte de mar practicas?</h1><div className="rejilla-barcos">{cat.barcos.map(b => <TarjetaBarco key={b.slug} b={b} />)}</div>
    {cs.length > 0 && <p className="creditos" id="creditos">Fotos recortadas de Wikimedia Commons: {cs.map((c, i) => <span key={c.nombre}>{i > 0 && ' · '}<a href={c.fuente} target="_blank" rel="noreferrer">{c.nombre}</a>, {c.autor} ({c.url ? <a href={c.url} target="_blank" rel="noreferrer">{c.licencia}</a> : c.licencia})</span>)}.</p>}</div>
}
