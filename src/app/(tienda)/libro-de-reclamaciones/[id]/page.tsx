import { notFound } from 'next/navigation'
import HojaReclamo from '@/components/HojaReclamo'
import Imprimir from '@/components/panel/Imprimir'
import { publico } from '@/lib/db'
import type { Reclamo } from '@/lib/reclamos'
export const dynamic = 'force-dynamic'
export const metadata = { title: 'Hoja de Reclamación', robots: { index: false, follow: false }, referrer: 'no-referrer' as const }
export default async function P({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const { data } = await publico().rpc('ver_reclamo', { p_id: id }), r = data as Reclamo | null; if (!r) notFound()
  return <div className="contenedor pagina angosta"><div className="no-imprimir"><h1>{r.respondido ? 'Tu hoja y nuestra respuesta' : 'Registramos tu hoja'}</h1><p>Guarda o imprime tu copia. Este enlace es privado: con él puedes volver a ver tu hoja y nuestra respuesta.</p></div><Imprimir /><HojaReclamo r={r} /></div>
}
