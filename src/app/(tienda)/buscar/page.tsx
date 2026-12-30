import { headers } from 'next/headers'
import Link from 'next/link'
import PaginaLista from '@/components/Pagina'
import { buscar } from '@/lib/busqueda'
import { getCatalogo, publico } from '@/lib/db'
import { whatsapp } from '@/lib/reglas'
export const metadata = { title: 'Buscar' }
export default async function Buscar({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const x = (await searchParams).q, q = (Array.isArray(x) ? x[0] : x ?? '').slice(0, 80), cat = await getCatalogo(), r = buscar(cat, q, 120)
  if (q.trim() && (await publico().rpc('permiso', { p_que: 'busqueda', p_visitante: (await headers()).get('x-real-ip') ?? 'local' })).data) await publico().rpc('anotar_busqueda', { p_texto: q, p_n: r.exacto ? r.productos.length : 0 })
  const lista = r.productos.length ? r.productos : cat.productos.filter(p => p.destacado !== null)
  return <PaginaLista key={q} cat={cat} titulo={q ? `Resultados para «${q}»` : 'Todos los productos'} lista={q ? lista : cat.productos} relevancia={!!q} nota={q && (r.correccion ? <p>Mostramos resultados para <b>{r.correccion}</b>.</p> : !r.exacto && <p>{r.productos.length ? 'No hay algo exacto, pero esto se parece.' : 'No encontramos eso. Mira estos destacados'} ¿No está lo que buscas? <a href={whatsapp(cat.ajustes.whatsapp, `Hola, busco: ${q}`)} target="_blank" rel="noreferrer">Pídelo por WhatsApp</a> o <Link href="/barco">busca por barco</Link>.</p>)} />
}
