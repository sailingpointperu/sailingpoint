import { salirPanel } from '../acciones'
import Avisos from '@/components/panel/Avisos'
import Menu from '@/components/panel/Menu'
import { equipo } from '@/lib/panel'
export default async function L({ children }: { children: React.ReactNode }) {
  const { yo, db } = await equipo(), { data } = await db.from('ajustes').select('valor').eq('clave', 'modo_prueba').maybeSingle()
  return <div className="marco"><Menu nombre={yo.nombre} admin={yo.rol === 'admin'} salir={salirPanel} /><main>{data?.valor === true && <p className="prueba">Modo de prueba: los pagos y comprobantes no son reales.</p>}{children}</main><Avisos /></div>
}
