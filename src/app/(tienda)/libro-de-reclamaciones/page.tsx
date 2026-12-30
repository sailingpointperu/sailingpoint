import Reclamar from '@/components/Reclamar'
import { getCatalogo } from '@/lib/db'
import { PROVEEDOR } from '@/lib/reclamos'
export const metadata = { title: 'Libro de Reclamaciones', description: 'Libro de Reclamaciones virtual de Sailing Point.' }
export default async function P() { const a = (await getCatalogo()).ajustes as any
  return <div className="contenedor pagina angosta"><h1>Libro de Reclamaciones</h1><p>{PROVEEDOR.razon} · RUC {PROVEEDOR.ruc}<br />{PROVEEDOR.domicilio}</p>
    {a.modo_prueba && a.reclamos && <p className="error caja">Esta web está en prueba. Si tienes un reclamo real, regístralo en nuestro <a href={a.reclamos} target="_blank" rel="noreferrer">Libro de Reclamaciones vigente</a>.</p>}
    <p>Registra aquí tu reclamo o queja. Te respondemos por escrito en un máximo de 15 días hábiles. Al terminar podrás imprimir tu hoja.</p><Reclamar /></div> }
