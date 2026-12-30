import { expect, test } from 'vitest'
import { createClient } from '@supabase/supabase-js'
import type { Catalogo } from '../src/lib/tipos'
const pub = process.env.LOCAL_PUBLICA ?? '', db = createClient('http://127.0.0.1:54321', pub || 'x', { auth: { persistSession: false } })
test.skipIf(!pub)('cada barco y deporte lleva a productos publicados', async () => {
  const { data } = await db.rpc('catalogo'), cat = data as Catalogo, cuenta = Object.fromEntries(cat.barcos.map(b => [b.slug, cat.productos.filter(p => p.barcos.includes(b.slug)).length])); console.log(cuenta)
  for (const s of ['420', 'snipe', 'lightning', 'j24', 'cruceros', 'windsurf', 'kitesurf', 'wingfoil', 'sup', 'big-surf']) expect(cuenta[s], s).toBeGreaterThan(4)
  expect(cat.barcos.some(b => b.slug === 'kite-wing')).toBe(false); expect(cat.productos.some(p => p.barcos.includes('kite-wing'))).toBe(false); expect(cat.barcos.every(b => b.imagen)).toBe(true)
})
