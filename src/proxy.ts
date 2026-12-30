import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

/** Mientras la web esté en prueba, solo entra quien tenga el enlace con el código. */
export async function proxy(req: NextRequest) {
  if (process.env.WEB_PUBLICA === 'si') return renovar(req)
  const clave = process.env.ACCESO_CLAVE
  if (!clave) return process.env.VERCEL ? new NextResponse('Web cerrada: falta configurar el acceso.', { status: 503 }) : renovar(req)
  const url = req.nextUrl
  if (/^\/api\/tareas\/(comprobantes|correos)$/.test(url.pathname)) return NextResponse.next() // la base las llama con su propia clave
  if (/^\/media\/[\w-]+\.webp$/.test(url.pathname)) return NextResponse.next() // fotos de producto dentro de los correos
  if (url.pathname === '/robots.txt') return NextResponse.next()
  if (url.searchParams.get('acceso') === clave) {
    url.searchParams.delete('acceso')
    const r = NextResponse.redirect(url)
    r.cookies.set('acceso', clave, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 60 * 60 * 24 * 90, path: '/' })
    return r
  }
  if (req.cookies.get('acceso')?.value === clave) { const r = await renovar(req); r.headers.set('X-Robots-Tag', 'noindex, nofollow'); return r }
  return new NextResponse('<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Sailing Point</title><body style="font-family:system-ui;display:grid;place-items:center;min-height:90vh;color:#17323a;text-align:center"><div><h1>Sailing Point</h1><p>Estamos preparando la nueva web.</p><p><a href="https://sailingpointperu.tiendada.com/" style="color:#1f5866">Ir a la tienda actual</a></p></div>', { status: 401, headers: { 'content-type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow' } })
}
/** Renueva la sesión antes de abrir el panel o la cuenta: las páginas no pueden escribir cookies. */
async function renovar(req: NextRequest) {
  let r = NextResponse.next({ request: req })
  if (!/^\/(panel|cuenta)/.test(req.nextUrl.pathname) || !req.cookies.getAll().some(c => c.name.startsWith('sb-'))) return r
  const db = createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLICA!, { cookies: {
    getAll: () => req.cookies.getAll(),
    setAll: cs => { for (const c of cs) req.cookies.set(c.name, c.value); r = NextResponse.next({ request: req }); for (const c of cs) r.cookies.set(c.name, c.value, { ...c.options, httpOnly: true, secure: !!process.env.VERCEL }) },
  } })
  await db.auth.getUser()
  return r
}
export const config = { matcher: ['/((?!_next/static|_next/image|logo.webp|logo-correo.png|icon.png).*)'] }
