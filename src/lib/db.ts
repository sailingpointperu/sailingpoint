import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { unstable_cache } from 'next/cache'
import { cookies } from 'next/headers'
import { cache } from 'react'
import type { Catalogo } from './tipos'

const URL_ = process.env.SUPABASE_URL ?? '', CLAVE = process.env.SUPABASE_PUBLICA ?? ''
/** Sin sesión: solo alcanza lo público. */
export const publico = () => createClient(URL_, CLAVE, { auth: { persistSession: false, autoRefreshToken: false } })
/** Con la sesión de quien navega: los permisos los decide la base. */
export async function sesion() {
  const jar = await cookies()
  return createServerClient(URL_, CLAVE, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: nuevas => { try { for (const c of nuevas) jar.set(c.name, c.value, { ...c.options, httpOnly: true, secure: process.env.NODE_ENV === 'production' && !!process.env.VERCEL }) } catch { /* en páginas no se pueden escribir cookies; lo hace la siguiente acción */ } },
    },
  })
}

/** Catálogo compartido entre servidores; el panel lo renueva al guardar. */
const leer = unstable_cache(async () => {
  const { data, error } = await publico().rpc('catalogo')
  if (error || !data) throw new Error('No se pudo leer el catálogo: ' + error?.message)
  const { llegadas = {}, ...cat } = data as Catalogo & { llegadas?: Record<string, string> }; for (const p of cat.productos) for (const v of p.variantes) if (!v.hay && llegadas[v.id]) v.llega = llegadas[v.id]
  return cat as Catalogo
}, ['catalogo'], { revalidate: 60, tags: ['catalogo'] })
export const getCatalogo = cache(leer)

export type Saber = { sitios: string[]; saberes: { tipo: 'respuesta' | 'pagina'; pregunta: string; respuesta: string }[] }
/** Lo aprobado por el equipo para el asistente. La base solo entrega textos sin costos ni datos de clientes. */
export const getSaber = cache(unstable_cache(async (): Promise<Saber> => {
  const { data, error } = await publico().rpc('saber_asistente'); if (error) throw new Error('saber: ' + error.message)
  return { saberes: data.saberes, sitios: [...new Set(String(data.sitios).toLowerCase().split(/[\s,;]+/).map(x => x.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '')).filter(x => /^([a-z0-9-]+\.)+[a-z]{2,}$/.test(x)))].slice(0, 30) }
}, ['saber'], { revalidate: 60, tags: ['catalogo'] }))
