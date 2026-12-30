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
  expect(await usarHerramienta(cat, 'calcular_envio', { distrito: 'Arequipa', subtotal_usd: 10 }, sal)).toMatchObject({ resultado: expect.stringContaining('pagar todo junto') })
  expect(await usarHerramienta(cat, 'estado_pedido', { numero: 1001, correo: 'otra@persona.test' }, sal)).toHaveProperty('error')
  expect(await usarHerramienta(cat, 'mostrar_productos', 'basura', sal)).toEqual({ mostrados: [] })
})
it('sin clave de IA igual responde', () => {
  expect(sinClaude(cat, '¿Cuánto cuesta el envío a Miraflores?').texto).toContain('4.50'); expect(sinClaude(cat, 'escota para ilca').productos.length).toBeGreaterThan(0); expect(sinClaude(cat, 'mi producto llegó roto').whatsapp).toBeTruthy()
})

it('si no está seguro deja la consulta al equipo y luego la completa', async () => {
  const anon = createClient(process.env.SUPABASE_URL!, process.env.LOCAL_PUBLICA!), admin = createClient(process.env.SUPABASE_URL!, process.env.LOCAL_SECRETA!)
  cola = [msg([usa('a', 'avisar_al_equipo', { resumen: '¿La base E6 está homologada?', motivo: 'dato' })], 'tool_use'), msg([{ type: 'text', text: 'Lo confirma el equipo.' }], 'end_turn')]
  const r = await conClaude(cat, [{ rol: 'cliente', texto: '¿La base E6 está homologada?' }], 'base', api, 'v-prueba'); expect(r.consulta).toMatch(/^[0-9a-f-]{36}$/); expect(r.whatsapp).toContain('homologada')
  cola = [msg([usa('b', 'avisar_al_equipo', { resumen: '¿La base E6 está homologada?', motivo: 'dato', nombre: 'Ana', contacto: '999888777' })], 'tool_use'), msg([{ type: 'text', text: 'Gracias.' }], 'end_turn')]
  const s = await conClaude(cat, [{ rol: 'cliente', texto: 'Soy Ana, 999888777' }], '', api, 'v-prueba', r.consulta); expect(s.consulta).toBe(r.consulta)
  const { data } = await admin.from('consultas').select('*').eq('id', r.consulta!).single(); expect(data).toMatchObject({ nombre: 'Ana', contacto: '999888777', motivo: 'dato', atendida: false })
  expect((await anon.from('consultas').select('id')).error?.code).toBe('42501')
  await admin.from('consultas').update({ atendida: true }).eq('id', r.consulta!); const otra = await anon.rpc('guardar_consulta', { p_visitante: 'v2', p_id: r.consulta, p_resumen: 'otra duda', p_motivo: 'x', p_nombre: '', p_contacto: '', p_pagina: '', p_charla: [] }); expect(otra.data).not.toBe(r.consulta)
})

const adm = () => createClient(process.env.SUPABASE_URL!, process.env.LOCAL_SECRETA!), pub = () => createClient(process.env.SUPABASE_URL!, process.env.LOCAL_PUBLICA!)
it('no deja enseñar costos, códigos ni datos de clientes', async () => {
  const a = adm(); await a.from('crm_clientes').upsert({ id: 'prueba-saber', nombre: 'Marisol Quispe Prueba' }).throwOnError()
  const { data: c } = await pub().rpc('guardar_consulta', { p_visitante: 's', p_id: null, p_resumen: 'duda', p_motivo: 'dato', p_nombre: 'Úrsula', p_contacto: '', p_pagina: '', p_charla: [] })
  const poner = (respuesta: string, consulta_id: string | null = null) => a.from('saberes').insert({ pregunta: '¿Pregunta de prueba?', respuesta, activo: true, consulta_id }).select('id').single()
  for (const m of ['Nos cuesta 12 dólares', 'El margen es 30%', 'Su costo es US$ 9', 'El EXW es 8', 'Precio de proveedor 7', `Pide el ${codigos.find(x => /[a-z]/i.test(x) && /\d/.test(x))}`, 'Como el de Marisol Quispe Prueba', 'Escribe a ana@correo.com', 'Llama al 999 888 777', 'Su DNI es 45678912', 'Va en la orden SP0185', 'Ver CT240']) expect((await poner(m)).error?.message, m).toContain('No se puede usar')
  expect((await poner('Se lo dije a Ursula', c)).error?.message).toContain('quien preguntó')
  for (const b of ['El costo de envío a Surco es US$ 4.50 y el recojo es sin costo.', 'Escríbenos al +51 962 007 830. Sirve para ILCA 4 y ILCA6.', 'La escota mide 13.5 m y el cabo es de 6 mm.']) { const r = await poner(b); expect(r.error, b).toBeNull(); await a.from('saberes').delete().eq('id', r.data!.id) }
})
it('solo usa lo aprobado y lo frena si deja de estar limpio', async () => {
  const a = adm(), { data } = await a.from('saberes').insert({ pregunta: '¿Dan clases?', respuesta: 'Lo ve Fulano Mengano Zeta.', activo: false }).select('id').single(), leer = async () => JSON.stringify((await pub().rpc('saber_asistente')).data)
  expect(await leer()).not.toContain('Dan clases'); await a.from('saberes').update({ activo: true }).eq('id', data!.id); expect(await leer()).toContain('Dan clases')
  await a.from('crm_clientes').upsert({ id: 'prueba-saber-2', nombre: 'Fulano Mengano Zeta' }); expect(await leer()).not.toContain('Dan clases')
  expect((await pub().from('saberes').select('id')).error?.code).toBe('42501'); expect((await pub().rpc('revisar_saber', { p_texto: 'x' })).error).not.toBeNull()
})
it('busca solo en sitios elegidos y cita la fuente', async () => {
  const saber = { sitios: ['ilcasailing.org'], saberes: [{ tipo: 'respuesta' as const, pregunta: '¿Dan clases?', respuesta: 'Dato-aprobado-77' }] }, cita = (url: string) => ({ type: 'web_search_result_location', url, title: 'Reglas', cited_text: 'x', encrypted_index: 'i' }), hallado = (url: string) => ({ type: 'web_search_result', url, title: 'Reglas', encrypted_content: 'e', page_age: null })
  const web = [{ type: 'text', text: 'Voy a buscar.' }, { type: 'server_tool_use', id: 's', name: 'web_search', input: { query: 'x' } }, { type: 'web_search_tool_result', tool_use_id: 's', content: [hallado('https://ilcasailing.org/r'), hallado('https://malo.com/r')] }]
  pedidos = []; cola = [msg([...web, { type: 'text', text: 'Según la clase, ' }, { type: 'text', text: 'sí.', citations: [cita('https://ilcasailing.org/r'), cita('https://malo.com/r')] }], 'end_turn')]
  const r = await conClaude(cat, [{ rol: 'cliente', texto: 'regla' }], '', api, '', undefined, saber)
  expect(r.texto).toBe('Según la clase, sí.'); expect(r.fuentes).toEqual([{ url: 'https://ilcasailing.org/r', titulo: 'Reglas', citada: true }])
  expect(pedidos[0].tools.at(-1)).toMatchObject({ name: 'web_search', allowed_domains: ['ilcasailing.org'] }); expect(pedidos[0].system[0].text).toContain('Dato-aprobado-77')
  cola = [msg([...web, { type: 'text', text: 'No lo encontré.' }], 'end_turn')]; expect((await conClaude(cat, [{ rol: 'cliente', texto: 'x' }], '', api, '', undefined, saber)).fuentes).toEqual([{ url: 'https://ilcasailing.org/r', titulo: 'Reglas', citada: false }])
  pedidos = []; cola = [msg([{ type: 'text', text: 'Hola' }], 'end_turn')]; const sin = await conClaude(cat, [{ rol: 'cliente', texto: 'x' }], '', api); expect(sin.fuentes).toBeUndefined(); expect(pedidos[0].tools.some((t: any) => t.name === 'web_search')).toBe(false)
})
