import { createServer } from 'node:http'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { conClaude, sinClaude, usarHerramienta, type Respuesta } from '@/lib/asistente'
import type { Catalogo } from '@/lib/tipos'

// Servidor que imita a la API de Claude: devuelve respuestas en orden y guarda lo que recibe.
let cola: unknown[] = [], pedidos: any[] = [], cat: Catalogo, codigos: string[]
const srv = createServer((q, r) => { let c = ''; q.on('data', d => c += d); q.on('end', () => { pedidos.push({ beta: q.headers['anthropic-beta'], ...JSON.parse(c) }); r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(cola.shift())) }) })
const msg = (content: unknown[], stop_reason: string) => ({ id: 'msg_1', type: 'message', role: 'assistant', model: 'x', content, stop_reason, usage: { input_tokens: 1, output_tokens: 1 } })
const usa = (id: string, name: string, input: unknown) => ({ type: 'tool_use', id, name, input })
let api: Anthropic
beforeAll(async () => {
  await new Promise<void>(r => srv.listen(0, r)); api = new Anthropic({ apiKey: 'prueba', baseURL: `http://127.0.0.1:${(srv.address() as any).port}`, maxRetries: 0 })
  cat = (await createClient(process.env.SUPABASE_URL!, process.env.LOCAL_PUBLICA!).rpc('catalogo')).data
  codigos = (await createClient(process.env.SUPABASE_URL!, process.env.LOCAL_SECRETA!).from('inventario').select('codigo').not('codigo', 'is', null)).data!.map(x => x.codigo).filter(c => c.length > 5)
})
afterAll(() => { srv.close() })

it('busca, muestra tarjetas y responde', async () => {
  pedidos = []; cola = [msg([usa('a', 'buscar_productos', { consulta: 'chaleco' })], 'tool_use'), msg([{ type: 'thinking', thinking: '', signature: 'firma' }, usa('b', 'mostrar_productos', { slugs: [cat.productos.find(p => /chaleco nob nylon/i.test(p.nombre))!.slug, 'no-existe'] })], 'tool_use'), msg([{ type: 'text', text: 'Este te sirve.' }], 'end_turn')]
  const r = await conClaude(cat, [{ rol: 'cliente', texto: 'Quiero un chaleco' }], cat.productos[0].slug, api)
  expect(r.texto).toBe('Este te sirve.'); expect(r.productos).toHaveLength(1); expect(pedidos).toHaveLength(3)
  expect(pedidos[0]).toMatchObject({ beta: 'server-side-fallback-2026-07-01', fallbacks: 'default', output_config: { effort: 'medium' } })
  expect(pedidos[0].messages[0].content).toContain(cat.productos[0].nombre); expect(pedidos[0].system[0]).toMatchObject({ cache_control: { type: 'ephemeral' } }); for (const p of cat.productos) expect(pedidos[0].system[0].text).toContain(p.slug)
  expect(pedidos[2].messages[3].content[0]).toEqual({ type: 'thinking', thinking: '', signature: 'firma' })
  expect(pedidos[2].messages[4].content[0]).toMatchObject({ type: 'tool_result', tool_use_id: 'b' })
})
it('un rechazo no muestra texto a medias y el ciclo tiene fin', async () => {
  cola = [msg([{ type: 'text', text: 'a medias' }], 'refusal')]; expect((await conClaude(cat, [{ rol: 'cliente', texto: 'x' }], '', api)).texto).not.toContain('medias')
  pedidos = []; cola = Array.from({ length: 20 }, (_, i) => msg([usa('t' + i, 'buscar_productos', { consulta: 'vela' })], 'tool_use')); await conClaude(cat, [{ rol: 'cliente', texto: 'x' }], '', api); expect(pedidos).toHaveLength(6)
})
it('nada de lo que recibe el modelo trae códigos, stock ni datos internos', async () => {
  const sal: Respuesta = { texto: '', productos: [] }; let todo = JSON.stringify(pedidos[0].system) + JSON.stringify(pedidos[0].tools)
  for (const q of ['vela', 'cabo', 'chaleco', 'timon']) todo += JSON.stringify(await usarHerramienta(cat, 'buscar_productos', { consulta: q }, sal))
  for (const p of cat.productos) todo += JSON.stringify(await usarHerramienta(cat, 'ver_producto', { slug: p.slug }, sal))
  // Hay opciones que en la tienda ya se llaman como su código: son texto público.
  const publicos = new Set(cat.productos.flatMap(p => p.opciones.flatMap(o => o.valores.map(v => v.nombre))))
  const palabras = new Set(todo.split(/[^A-Za-z0-9_-]+/)); expect(codigos.length).toBeGreaterThan(400); expect(codigos.filter(c => palabras.has(c) && !publicos.has(c))).toEqual([])
  expect(todo).not.toMatch(/"(stock|unidades|codigo|costo_compra|pocas)"/)
  for (const p of cat.productos.filter(p => p.cotizar)) expect(JSON.stringify(await usarHerramienta(cat, 'ver_producto', { slug: p.slug }, sal))).not.toMatch(/US\$ [1-9]/)
})
it('calcula envío y exige número y correo para un pedido', async () => {
  const sal: Respuesta = { texto: '', productos: [] }
  expect(await usarHerramienta(cat, 'calcular_envio', { distrito: 'miraflores', subtotal_usd: 150 }, sal)).toMatchObject({ costo: 'gratis' })
  expect(await usarHerramienta(cat, 'calcular_envio', { distrito: 'Arequipa', subtotal_usd: 10 }, sal)).toMatchObject({ resultado: expect.stringContaining('WhatsApp') })
  expect(await usarHerramienta(cat, 'estado_pedido', { numero: 1001, correo: 'otra@persona.test' }, sal)).toHaveProperty('error')
  expect(await usarHerramienta(cat, 'mostrar_productos', 'basura', sal)).toEqual({ mostrados: [] })
})
it('sin clave de IA igual responde', () => {
  expect(sinClaude(cat, '¿Cuánto cuesta el envío a Miraflores?').texto).toContain('4.50'); expect(sinClaude(cat, 'escota para ilca').productos.length).toBeGreaterThan(0); expect(sinClaude(cat, 'mi producto llegó roto').whatsapp).toBeTruthy()
})
