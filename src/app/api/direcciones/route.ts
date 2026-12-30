import { getCatalogo, publico } from '@/lib/db'
import { buscarDirecciones } from '@/lib/direcciones'
/** Al mapa solo llega el texto de la dirección: ni el nombre ni el contacto del cliente. */
export async function GET(req: Request) {
  const s = new URL(req.url).searchParams, q = (s.get('q') ?? '').slice(0, 120).trim(); if (q.length < 4) return Response.json({ lista: [] })
  if ((await publico().rpc('permiso', { p_que: 'direccion', p_visitante: req.headers.get('x-real-ip') ?? 'local' })).data === false) return Response.json({ lista: null })
  const { zonas } = await getCatalogo(); return Response.json({ lista: await buscarDirecciones(q, s.get('distrito') ?? '', (s.get('otro') ?? '').slice(0, 60), zonas.map(z => z.distrito)) }, { headers: { 'Cache-Control': 'private, max-age=300' } })
}
