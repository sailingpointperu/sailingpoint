// Pruebas contra la base LOCAL (scripts/local-db.sh). Se saltan si no está encendida.
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { beforeAll, describe, expect, it } from 'vitest'
const url = 'http://127.0.0.1:54321'
const pub = process.env.LOCAL_PUBLICA ?? '', sec = process.env.LOCAL_SECRETA ?? ''
const op = { auth: { persistSession: false } }
const anon = createClient(url, pub || 'x', op), adm = createClient(url, sec || 'x', op), equipo = createClient(url, pub || 'x', op), cliente = createClient(url, pub || 'x', op)
const enLima = { tipo: 'envio', distrito: 'Barranco', direccion: 'Av. Prueba 123' }
const base = (items: unknown, extra = {}) => ({ nombre: 'Cliente Ficticio', correo: 'cliente@example.com', celular: '999999999', items, entrega: { tipo: 'recojo' }, comprobante: { tipo: 'boleta' }, medio_pago: 'tarjeta', ...extra })
const crear = (p: unknown) => anon.rpc('crear_pedido', { p })
const stock = async (id: string) => (await adm.from('inventario').select('stock').eq('variante_id', id).single()).data!.stock as number
let A: any, caro: any, cot: any

describe.skipIf(!pub)('base de datos', () => {
  beforeAll(async () => {
    for (const [c, correo] of [[equipo, 'equipo@example.com'], [cliente, 'cliente@example.com']] as const) {
      await adm.auth.admin.createUser({ email: correo, password: 'clave-de-prueba-1', email_confirm: true })
      const r = await c.auth.signInWithPassword({ email: correo, password: 'clave-de-prueba-1' }); expect(r.error).toBeNull()
      if (c === equipo) await adm.from('equipo').upsert({ user_id: r.data.user!.id, correo, nombre: 'Equipo Prueba', rol: 'admin' })
    }
    const v = (await adm.from('variantes').select('id,precio,oferta,producto_id,productos!variantes_producto_id_fkey!inner(cotizar,visible)').eq('productos.cotizar', false)).data!
    const inv = new Map((await adm.from('inventario').select('variante_id,stock')).data!.map(i => [i.variante_id, i.stock]))
    A = v.find(x => x.precio >= 20 && x.precio < 60 && !x.oferta && inv.get(x.id) >= 6); caro = v.find(x => x.precio > 210 && inv.get(x.id) > 1)
    expect((await adm.from('inventario').update({ stock: 40 }).eq('variante_id', A.id)).error).toBeNull() // la base es desechable: alcanza para todas las pruebas
    cot = (await adm.from('variantes').select('id,productos!variantes_producto_id_fkey!inner(cotizar)').eq('productos.cotizar', true).limit(1)).data![0]
  })
  it('el público no lee tablas ni llama funciones internas', async () => {
    for (const t of ['inventario', 'pedidos', 'clientes', 'cupones', 'equipo', 'productos', 'disponible', 'pagos', 'invitaciones', 'busquedas', 'bitacora'])
      for (const c of [anon, cliente]) { const r = await c.from(t).select('*').limit(1); expect(r.error || r.data!.length === 0, t).toBeTruthy() }
    for (const [f, a] of [['confirmar_pago', { p_pedido: crypto.randomUUID(), p_pasarela: 'x', p_referencia: 'x', p_monto: 1 }], ['armar_pedido', { p: {}, p_canal: 'tienda' }], ['importar_catalogo', { d: {} }], ['usar_cupo', { p_clave: 'a', p_max: 1 }], ['valor_cupon', { p_codigo: 'A', p_sub: 1 }], ['equipo_stock', { p_variante: A.id, p_cantidad: 99, p_motivo: '' }], ['reporte_pedidos', { p_desde: '2020-01-01', p_hasta: '2030-01-01' }]] as const)
      for (const c of [anon, cliente]) expect((await c.rpc(f, a)).error, f).toBeTruthy()
    expect((await cliente.from('productos').update({ nombre: 'x' }).eq('id', A.producto_id).select()).data ?? []).toEqual([])
    expect((await cliente.from('equipo').insert({ user_id: (await cliente.auth.getUser()).data.user!.id, correo: 'a@a.aa', nombre: 'x' })).error).toBeTruthy()
  })
  it('el catálogo público no trae stock, códigos ni precios por cotizar', async () => {
    const c = (await anon.rpc('catalogo')).data; const t = JSON.stringify(c)
    expect(c.productos).toHaveLength(348); expect(c.resenas).toHaveLength(79)
    expect(t).not.toMatch(/"(stock|codigo|sku|unidades|saldo)"/)
    expect(c.productos.filter((p: any) => p.cotizar).flatMap((p: any) => p.variantes).every((v: any) => v.precio === null)).toBe(true)
    expect((await adm.from('variantes').select('precio').eq('id', cot.id).single()).data!.precio).toBeNull()
  })
  it('recalcula precio y envío; ignora lo que mande el navegador', async () => {
    const r = await crear(base([{ id: A.id, cantidad: 2, precio: 0.01 }], { entrega: enLima, total: 1 })); expect(r.error).toBeNull()
    const sub = A.precio * 2; expect(r.data.total).toBeCloseTo(sub + (sub >= 150 ? 0 : 4.5), 2)
  })
  it('rechaza lo inválido', async () => {
    const malo = async (p: unknown, re: RegExp) => expect((await crear(p)).error?.message).toMatch(re)
    await malo(base([]), /vacío/); await malo(base([{ id: A.id, cantidad: 0 }]), /cantidades/); await malo(base([{ id: A.id, cantidad: -1 }, { id: caro.id, cantidad: 1 }]), /cantidades/)
    await malo(base([{ id: cot.id, cantidad: 1 }]), /cotiza/); await malo(base([{ id: A.id, cantidad: 999 }]), /solo quedan|cantidad/); await malo(base([{ nombre: 'Libre', precio: 0, cantidad: 1 }]), /vacío/)
    await malo(base([{ id: caro.id, cantidad: 1 }]), /S\/ 700/); await malo(base([{ id: A.id, cantidad: 1 }], { comprobante: { tipo: 'factura', numero: '20100070971', razon: 'X SAC' } }), /RUC/)
    await malo(base([{ id: A.id, cantidad: 1 }], { medio_pago: 'efectivo' }), /cómo pagar/); await malo(base([{ id: A.id, cantidad: 1 }], { entrega: { tipo: 'envio', distrito: 'Barranco' } }), /dirección/)
    await malo(base([{ id: A.id, cantidad: 1 }], { cupon: 'NOEXISTE' }), /código/)
  })
  it('doble clic crea un solo pedido; pagar dos veces descuenta una vez', async () => {
    const p = base([{ id: A.id, cantidad: 1 }], { clave: crypto.randomUUID() }); const [x, y] = [await crear(p), await crear(p)]
    expect(x.data.token).toBe(y.data.token); const antes = await stock(A.id)
    const pagos = await Promise.all([1, 2, 3].map(() => anon.rpc('simular_pago', { p_token: x.data.token, p_aprobado: true })))
    expect(pagos.filter(q => q.data === true)).toHaveLength(1); expect(await stock(A.id)).toBe(antes - 1)
    const v = (await anon.rpc('ver_pedido', { p_token: x.data.token })).data; expect(v.estado).toBe('pagado'); expect(v.documento.estado).toBe('prueba')
    expect(JSON.stringify(v)).not.toMatch(/nota_interna|cliente_id/)
  })
  it('dos personas pagan la última unidad: el segundo queda en alerta', async () => {
    const s = await stock(A.id); await equipo.rpc('equipo_stock', { p_variante: A.id, p_cantidad: 1, p_motivo: 'prueba', p_fijar: true })
    const ps = await Promise.all([1, 2].map(() => crear(base([{ id: A.id, cantidad: 1 }])))); await Promise.all(ps.map(p => anon.rpc('simular_pago', { p_token: p.data.token, p_aprobado: true })))
    const q = (await adm.from('pedidos').select('alerta_stock').in('token', ps.map(p => p.data.token))).data!; expect(q.filter(z => z.alerta_stock)).toHaveLength(1)
    expect((await crear(base([{ id: A.id, cantidad: 1 }]))).error?.message).toMatch(/agotó/)
    await equipo.rpc('equipo_stock', { p_variante: A.id, p_cantidad: s, p_motivo: 'prueba', p_fijar: true })
  })
  it('venta manual con línea libre, estados y cancelación devuelve stock', async () => {
    const antes = await stock(A.id)
    const r = await equipo.rpc('equipo_crear_pedido', { p: base([{ id: A.id, cantidad: 2 }, { nombre: 'Servicio de prueba', precio: 15, cantidad: 1 }], { canal: 'whatsapp', medio_pago: 'efectivo', descuento: 5, orden_sp: 'SP-000' }) }); expect(r.error).toBeNull()
    const ped = async () => (await equipo.from('pedidos').select('*').eq('id', r.data).single()).data!
    expect((await ped()).total).toBeCloseTo(A.precio * 2 + 10, 2)
    expect((await equipo.rpc('equipo_estado', { p_pedido: r.data, p_estado: 'entregado' })).error?.message).toMatch(/pagado/)
    await equipo.rpc('equipo_separar', { p_pedido: r.data }); expect(await stock(A.id)).toBe(antes - 2)
    await equipo.rpc('equipo_estado', { p_pedido: r.data, p_estado: 'pagado' }); expect(await stock(A.id)).toBe(antes - 2); expect((await ped()).estado).toBe('pagado')
    await equipo.rpc('equipo_estado', { p_pedido: r.data, p_estado: 'cancelado' }); expect(await stock(A.id)).toBe(antes)
    expect((await equipo.from('pedidos').update({ total: 1 }).eq('id', r.data)).error).toBeTruthy()
  })
  it('kits descuentan sus piezas', async () => {
    const kit = (await adm.from('productos').insert({ slug: 'kit-prueba-' + Date.now(), nombre: 'Kit prueba' }).select().single()).data!
    const v = (await adm.from('variantes').insert({ producto_id: kit.id, precio: 50 }).select().single()).data!
    await adm.from('kits').insert({ producto_id: kit.id, variante_id: A.id, cantidad: 2 }); const antes = await stock(A.id)
    const p = await crear(base([{ id: v.id, cantidad: 1 }])); expect(p.error).toBeNull(); await anon.rpc('simular_pago', { p_token: p.data.token, p_aprobado: true })
    expect(await stock(A.id)).toBe(antes - 2); expect((await crear(base([{ id: v.id, cantidad: 500 }]))).error).toBeTruthy(); await adm.from('productos').delete().eq('id', kit.id)
  })
  it('cupón de un uso y gift card con saldo', async () => {
    const c = 'PRUEBA' + Date.now(), g = 'GIFT' + Date.now()
    await adm.from('cupones').insert([{ codigo: c, tipo: 'porcentaje', valor: 10 }, { codigo: g, tipo: 'gift_card', valor: 500, saldo: 500 }])
    const p = await crear(base([{ id: A.id, cantidad: 1 }], { cupon: c.toLowerCase() })); expect(p.data.total).toBeCloseTo(A.precio - Math.round(A.precio * 10) / 100, 2)
    await anon.rpc('simular_pago', { p_token: p.data.token, p_aprobado: true }); expect((await crear(base([{ id: A.id, cantidad: 1 }], { cupon: c }))).error?.message).toMatch(/código/)
    const q = await crear(base([{ id: A.id, cantidad: 1 }], { cupon: g })); expect(q.data.total).toBe(0); expect((await anon.rpc('ver_pedido', { p_token: q.data.token })).data.estado).toBe('pagado')
    expect((await adm.from('cupones').select('saldo').eq('codigo', g).single()).data!.saldo).toBeCloseTo(500 - A.precio, 2)
  })
  const prov = { tipo: 'envio', distrito: 'Arequipa', direccion: 'Calle Prueba 123' }, ver = async (t: string) => (await anon.rpc('ver_pedido', { p_token: t })).data, simular = (t: string) => anon.rpc('simular_pago', { p_token: t, p_aprobado: true }), idDe = async (t: string) => (await adm.from('pedidos').select('id').eq('token', t).single()).data!.id
  it('provincia: no se cobra hasta que el equipo pone el envío', async () => {
    const t = (await crear(base([{ id: A.id, cantidad: 1 }], { entrega: prov }))).data.token, id = await idDe(t), antes = await stock(A.id); expect((await ver(t)).falta).toBe('envio')
    expect((await simular(t)).error?.message).toMatch(/envío/); expect((await equipo.rpc('equipo_estado', { p_pedido: id, p_estado: 'pagado' })).error?.message).toMatch(/envío/); expect((await equipo.rpc('equipo_resumen')).data.por_envio).toBeGreaterThan(0)
    expect((await anon.rpc('equipo_envio', { p_pedido: id, p_monto: 1 })).error).toBeTruthy(); expect((await equipo.rpc('equipo_envio', { p_pedido: id, p_monto: 12.5 })).error).toBeNull()
    const p = await ver(t); expect(p.falta).toBeNull(); expect(p.total).toBeCloseTo(A.precio + 12.5, 2); expect((await adm.from('correos').select('tipo').eq('pedido_id', id)).data!.map(c => c.tipo)).toContain('envio_listo')
    expect((await simular(t)).data).toBe(true); expect(await stock(A.id)).toBe(antes - 1)
  })
  it('gift card en provincia: cubre también el envío y se paga sola al definirlo', async () => {
    const g = 'GIFTP' + Date.now(); await adm.from('cupones').insert({ codigo: g, tipo: 'gift_card', valor: 500, saldo: 500 })
    const r = await crear(base([{ id: A.id, cantidad: 1 }], { entrega: prov, cupon: g })); expect(r.data.total).toBe(0); expect((await ver(r.data.token)).estado).toBe('pendiente')
    expect((await equipo.rpc('equipo_envio', { p_pedido: await idDe(r.data.token), p_monto: 10 })).error).toBeNull(); expect(await ver(r.data.token)).toMatchObject({ estado: 'pagado', total: 0 }); expect((await adm.from('cupones').select('saldo').eq('codigo', g).single()).data!.saldo).toBeCloseTo(490 - A.precio, 2)
  })
  it('si el envío pasa la boleta de S/ 700, pide el documento antes de cobrar', async () => {
    const t = (await crear(base([{ id: A.id, cantidad: 1 }], { entrega: prov }))).data.token; await equipo.rpc('equipo_envio', { p_pedido: await idDe(t), p_monto: 250 }); expect((await ver(t)).falta).toBe('documento'); expect((await simular(t)).error?.message).toMatch(/documento/)
    expect((await anon.rpc('completar_documento', { p_token: t, p_documento: 'DNI', p_numero: '123' })).error?.message).toMatch(/documento/); expect((await anon.rpc('completar_documento', { p_token: t, p_documento: 'DNI', p_numero: '12345678' })).error).toBeNull(); expect((await simular(t)).data).toBe(true)
    expect((await anon.rpc('completar_documento', { p_token: t, p_documento: 'DNI', p_numero: '87654321' })).error).toBeTruthy()
  })
  it('pago en soles: exacto marca pagado; otro monto queda por revisar', async () => {
    const nuevo = async () => { const t = (await crear(base([{ id: A.id, cantidad: 1 }]))).data.token; return (await adm.from('pedidos').select('id,total,tipo_cambio').eq('token', t).single()).data! }, pagar = (id: string, m: number, mon: string) => adm.rpc('confirmar_pago', { p_pedido: id, p_pasarela: 'izipay', p_referencia: crypto.randomUUID(), p_monto: m, p_comprobante: 'prueba', p_moneda: mon }), ped = async (id: string) => (await adm.from('pedidos').select('estado,alerta_pago,pagos(monto,moneda,monto_usd)').eq('id', id).single()).data!
    const x = await nuevo(), s = Math.round(x.total * x.tipo_cambio * 100) / 100; expect((await pagar(x.id, s, 'PEN')).data).toBe(true); expect(await ped(x.id)).toMatchObject({ estado: 'pagado', alerta_pago: false, pagos: [{ monto: s, moneda: 'PEN', monto_usd: x.total }] })
    const y = await nuevo(); expect((await pagar(y.id, y.total, 'PEN')).data).toBe(false); expect(await ped(y.id)).toMatchObject({ estado: 'pendiente', alerta_pago: true }); expect((await pagar(y.id, 1, 'EUR')).error).toBeTruthy()
    expect((await equipo.from('pedidos').update({ alerta_pago: false }).eq('id', y.id)).error).toBeNull(); expect((await anon.rpc('confirmar_pago', { p_pedido: y.id, p_pasarela: 'x', p_referencia: 'x', p_monto: 1, p_moneda: 'PEN' })).error).toBeTruthy()
  })
  it('factura: exige la dirección fiscal y la guarda', async () => {
    const com = { tipo: 'factura', documento: 'RUC', numero: '20100070970', razon: 'EMPRESA SAC' }; expect((await crear(base([{ id: A.id, cantidad: 1 }], { comprobante: com }))).error?.message).toMatch(/dirección fiscal/)
    const r = await crear(base([{ id: A.id, cantidad: 1 }], { comprobante: { ...com, direccion: 'Av. Prueba 100, Lima' } })); expect(r.error).toBeNull(); expect((await ver(r.data.token)).comprobante.direccion).toBe('Av. Prueba 100, Lima')
  })
  it('tipo de cambio: lee SUNAT y no acepta datos raros', async () => {
    const leer = async (t: string) => (await adm.rpc('leer_tipo_cambio', { p_texto: t })).data, tc = async () => (await adm.from('ajustes').select('valor').eq('clave', 'tipo_cambio').single()).data!.valor, a = await tc()
    expect(await leer('30/12/2026|3.5|3.506|\n')).toBe('ok'); expect(await tc()).toEqual({ venta: 3.506, fecha: '2026-12-30' })
    for (const [t, re] of [['<html>', /legible/], ['30/12/2026|3.5|9.9|', /rango/], ['99/99/2026|3.5|3.5|', /rango/], ['30/12/2026|3.5|4.2|', /distinto/]] as const) expect(await leer(t)).toMatch(re)
    await leer('01/12/2026|3.4|3.41|'); expect((await tc()).venta).toBe(3.506); expect((await anon.rpc('leer_tipo_cambio', { p_texto: '' })).error).toBeTruthy(); await adm.from('ajustes').update({ valor: a }).eq('clave', 'tipo_cambio')
  })
  it('límite por visitante sin afectar a otros', async () => {
    const v = crypto.randomUUID(), pide = async (x: string) => (await anon.rpc('permiso', { p_que: 'codigo', p_visitante: x })).data; for (let i = 0; i < 15; i++) expect(await pide(v)).toBe(true)
    expect(await pide(v)).toBe(false); expect(await pide(v + 'x')).toBe(true); expect((await anon.rpc('permiso', { p_que: 'otro', p_visitante: v })).data).toBe(false)
  })
  it('los dos kits vigentes descuentan sus piezas', async () => {
    await adm.rpc('cargar_kits'); expect((await adm.rpc('cargar_kits')).data).toBe(0); const ps = ['PV-7AA79856', 'PV-D52D5BD5'], antes = await Promise.all(ps.map(stock)), propio = await stock('PR-4D663D83')
    const r = await crear(base([{ id: 'PR-4D663D83', cantidad: 1 }])); expect(r.error).toBeNull(); expect((await simular(r.data.token)).data).toBe(true); expect(await Promise.all(ps.map(stock))).toEqual([antes[0] - 10, antes[1] - 13]); expect(await stock('PR-4D663D83')).toBe(propio)
  })
  it('mis pedidos solo con el correo verificado, y reporte de 26 columnas', async () => {
    expect((await cliente.rpc('mis_pedidos')).data.length).toBeGreaterThan(0); expect((await equipo.rpc('mis_pedidos')).data).toEqual([]); expect((await anon.rpc('mis_pedidos')).error).toBeTruthy()
    const f = (await equipo.rpc('reporte_pedidos', { p_desde: '2020-01-01', p_hasta: '2100-01-01' })).data; expect(Object.keys(f[0])).toHaveLength(26)
  })
  it('las reseñas nuevas esperan revisión', async () => {
    const p = await crear(base([{ id: A.id, cantidad: 1 }])); expect((await anon.rpc('dejar_resena', { p_token: p.data.token, p_estrellas: 5, p_texto: 'x' })).error).toBeTruthy()
    await anon.rpc('simular_pago', { p_token: p.data.token, p_aprobado: true }); expect((await anon.rpc('dejar_resena', { p_token: p.data.token, p_estrellas: 5, p_texto: 'Bien' })).data).toBe(true)
    expect((await anon.rpc('catalogo')).data.resenas).toHaveLength(79)
  })
  it('libro de reclamaciones: correlativo, privado, con plazo y respuesta que no se cambia', async () => {
    const h = (x = {}) => ({ clave: crypto.randomUUID(), nombre: 'Cliente Ficticio', domicilio: 'Av. Prueba 123, Surco', tipo_doc: 'DNI', documento: '12345678', telefono: '999999999', correo: 'cliente@example.com', bien: 'producto', descripcion: 'Polea', monto: '20.50', moneda: 'USD', tipo: 'reclamo', detalle: 'Llegó con una pieza rota.', solicitud: 'Cambio', conforme: true, ...x })
    const nuevo = (p: any) => anon.rpc('crear_reclamo', { p }), uno = h(), a = await nuevo(uno); expect(a.error).toBeNull(); expect((await nuevo(uno)).data).toBe(a.data)
    const varias = await Promise.all([1, 2, 3, 4].map(() => nuevo(h()))), ns = (await adm.from('reclamos').select('numero').order('numero')).data!.map(r => r.numero); expect(varias.every(r => !r.error)).toBe(true); expect(ns).toEqual(ns.map((_, k) => k + 1))
    for (const [x, re] of [[{ documento: '123' }, /documento/], [{ conforme: false }, /conforme/], [{ detalle: 'mal' }, /qué pasó/], [{ monto: '-5' }, /monto/], [{ tipo: 'otro' }, /reclamo o una queja/], [{ apoderado: { nombre: 'Ana' } }, /representante/]] as const) expect((await nuevo(h(x))).error?.message).toMatch(re)
    for (const c of [anon, cliente]) { const r = await c.from('reclamos').select('*'); expect(r.error || !r.data!.length).toBeTruthy(); expect((await c.rpc('equipo_responder_reclamo', { p_id: a.data, p_acciones: 'x', p_respuesta: 'x', p_fecha: null })).error).toBeTruthy() }
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date()), resp = (r: string, f: string | null) => equipo.rpc('equipo_responder_reclamo', { p_id: a.data, p_acciones: 'Revisado', p_respuesta: r, p_fecha: f }), ver = async () => (await anon.rpc('ver_reclamo', { p_id: a.data })).data
    expect((await resp('Borrador interno', null)).error).toBeNull(); expect(JSON.stringify(await ver())).not.toMatch(/Borrador|respondido_por|clave/)
    expect((await resp('Te cambiamos la pieza.', '2020-01-01')).error?.message).toMatch(/fecha/); expect((await resp('Te cambiamos la pieza.', hoy)).error).toBeNull(); expect((await ver()).respuesta).toMatch(/cambiamos/); expect((await resp('Otra respuesta.', hoy)).error?.message).toMatch(/ya fue respondida/)
    expect((await adm.rpc('sumar_habiles', { p_desde: '2026-12-30', p_dias: 15 })).data).toBe('2027-01-20')
  })
  it('emisión automática: apagada no entrega nada; encendida no repite', async () => {
    const mal = await anon.rpc('tareas_comprobantes', { p_clave: 'x', p_series: {}, p_demo: true }); expect(mal.error).toBeTruthy(); expect((await anon.from('claves_tareas').select('*')).error).toBeTruthy()
    const k = (await adm.from('claves_tareas').select('clave').eq('nombre', 'comprobantes').single()).data!.clave, toma = async () => (await anon.rpc('tareas_comprobantes', { p_clave: k, p_series: { boleta: 'BBB1', factura: 'FFF1' }, p_demo: true })).data as any[]
    expect(await toma()).toEqual([]); await adm.from('ajustes').update({ valor: true }).eq('clave', 'emision_automatica')
    const todo: any[] = []; for (let i = 0; i < 40; i++) { const r = await Promise.all([toma(), toma()]); if (!r.flat().length) break; todo.push(...r.flat()) }
    expect(todo.length).toBeGreaterThan(0); expect(new Set(todo.map(c => c.id)).size).toBe(todo.length); expect(new Set(todo.map(c => c.serie + c.numero)).size).toBe(todo.length); expect(todo[0].pedido.pedido_items.length).toBeGreaterThan(0)
    const x = todo[0].id; await anon.rpc('tarea_comprobante', { p_clave: k, p_id: x, p_enlace: 'https://x/a.pdf', p_error: 'SUNAT 2800', p_sunat: 'rechazado' }); await adm.from('comprobantes').update({ proximo: '2020-01-01' }).gt('id', 0)
    expect((await toma()).map(c => c.id)).not.toContain(x); await adm.from('ajustes').update({ valor: false }).eq('clave', 'emision_automatica'); expect((await adm.rpc('llamar_tareas')).data).toBe('apagado')
  })
  it('web a Sheets: pide la clave, no sale nada en prueba y las columnas calzan', async () => {
    const k = (await equipo.rpc('equipo_clave_sync')).data as string, pide = (c: string, t: string) => anon.rpc('exportar_a_hojas', { p_clave: c, p_tipo: t, p_desde: '2026-01-01' })
    expect((await pide('mala', 'stock')).error?.message).toMatch(/Clave/); expect((await pide(k, 'pedidos')).error?.message).toMatch(/en prueba/)
    await adm.from('ajustes').update({ valor: false }).eq('clave', 'modo_prueba'); const p = await pide(k, 'pedidos'), s = await pide(k, 'stock'); await adm.from('ajustes').update({ valor: true }).eq('clave', 'modo_prueba')
    const js = readFileSync('integraciones/web-a-sheets.gs', 'utf8'), g = new Function(js + ';return { COL_PEDIDOS_, COL_STOCK_, matriz_ }')(); expect(Object.keys(p.data[0]).sort()).toEqual([...g.COL_PEDIDOS_].sort()); expect(Object.keys(s.data[0]).sort()).toEqual([...g.COL_STOCK_].sort()); expect(g.matriz_(['a'], [{ a: '=X' }, { a: null }])).toEqual([['a'], ["'=X"], ['']])
    expect((await equipo.rpc('reporte_pedidos', { p_desde: '2026-01-01', p_hasta: '2027-12-31' })).data!.length).toBeGreaterThan(0); expect((await cliente.rpc('reporte_pedidos', { p_desde: '2026-01-01', p_hasta: '2027-12-31' })).error).toBeTruthy()
  })
  it('correos automáticos: apagados, con clave, sin repetir ni mandar avisos viejos', async () => {
    const k = (await adm.from('claves_tareas').select('clave').eq('nombre', 'correos').single()).data!.clave, pide = (c = k) => anon.rpc('tareas_correos', { p_clave: c }), pon = (v: boolean) => adm.from('ajustes').update({ valor: v }).eq('clave', 'correos_automaticos')
    for (const c of [anon, cliente]) { const r = await c.from('claves_tareas').select('*'); expect(r.error || !r.data!.length).toBeTruthy() }
    expect((await pide('x')).error?.code).toBe('42501'); expect((await pide()).data).toEqual([])
    await adm.from('correos').update({ creado: '2026-01-01' }).gt('id', 0); const { data: l } = await adm.from('correos').select('id,pedido_id,pedidos!inner(estado)').eq('tipo', 'recibido').limit(200), pend = l!.find((x: any) => x.pedidos.estado === 'pendiente')!, pag = l!.find((x: any) => x.pedidos.estado !== 'pendiente')!
    await adm.from('correos').update({ creado: new Date(Date.now() - 6e5).toISOString() }).in('id', [pend.id, pag.id]); await pon(true)
    try {
      const a = await pide(); expect(a.error).toBeNull(); expect(a.data.map((x: any) => x.id)).toEqual([pend.id]); expect(a.data[0]).toMatchObject({ tipo: 'recibido', prueba: true }); expect(a.data[0].pedido.pedido_items.length).toBeGreaterThan(0)
      expect((await pide()).data).toEqual([]); expect((await adm.from('correos').select('estado').eq('id', pag.id).single()).data!.estado).toBe('omitido')
      await anon.rpc('tarea_correo', { p_clave: k, p_id: pend.id, p_para: 'p@p.test', p_error: null }); await anon.rpc('tarea_correo', { p_clave: k, p_id: pend.id, p_para: 'p@p.test', p_error: 'tarde' }); expect((await adm.from('correos').select('estado,enviado_a').eq('id', pend.id).single()).data).toEqual({ estado: 'enviado', enviado_a: 'p@p.test' })
    } finally { await pon(false) }
  })
  it('pide cotización: valida, queda privada y se cierra al enviar', async () => {
    const { data: pr } = await adm.from('productos').select('id,visible').eq('cotizar', true).eq('visible', true).limit(1).single(), p = { nombre: 'Ana Prueba', correo: 'ANA@example.com', celular: '', producto: pr!.id, detalle: 'Rojo', cantidad: '2', mensaje: 'x'.repeat(3000) }
    for (const x of [{ ...p, correo: 'nada' }, { ...p, nombre: '' }, { ...p, producto: 'NO' }]) expect((await anon.rpc('pedir_cotizacion', { p: x })).error?.code).toBe('P0001')
    const r = await anon.rpc('pedir_cotizacion', { p }); expect(r.error).toBeNull()
    for (const c of [anon, cliente]) { const l = await c.from('solicitudes').select('*'); expect(l.error || l.data!.length === 0).toBeTruthy(); expect((await c.from('solicitudes').update({ estado: 'descartada' }).eq('id', r.data).select()).data ?? []).toEqual([]) }
    const s = (await equipo.from('solicitudes').select('*').eq('id', r.data).single()).data; expect(s).toMatchObject({ correo: 'ana@example.com', cantidad: 2, estado: 'nueva' }); expect(s.mensaje).toHaveLength(1000)
    const n = await equipo.rpc('equipo_cotizar', { p: { cliente: 'Ana Prueba', correo: 'ana@example.com', items: [{ producto: 'Bote', cantidad: 2, precio: 100, desc: 0, entrega: 'A pedido' }] } }); expect(n.error).toBeNull()
    expect((await equipo.from('solicitudes').update({ estado: 'cotizada', cotizacion: n.data }).eq('id', r.data)).error).toBeNull()
    expect((await equipo.rpc('equipo_cotizacion_estado', { p_numero: n.data, p_estado: 'Enviada' })).error).toBeNull(); expect((await adm.from('solicitudes').select('estado').eq('id', r.data).single()).data!.estado).toBe('respondida')
  })
  it('mis datos: solo los del correo verificado, y nada si el CRM tiene ese correo repetido', async () => {
    expect((await anon.rpc('mis_datos')).error).toBeTruthy()
    const c2 = createClient(url, pub, op); await adm.auth.admin.createUser({ email: 'crm@example.com', password: 'clave-de-prueba-1', email_confirm: true }); await c2.auth.signInWithPassword({ email: 'crm@example.com', password: 'clave-de-prueba-1' })
    expect((await adm.from('crm_clientes').upsert([{ id: 'T1', nombre: 'Del CRM', telefono: '51999', correo: 'CRM@example.com', direccion: 'Calle Uno 1', tipo_doc: 'DNI', documento: '12345678' }, { id: 'T2', nombre: 'Otra Persona', correo: 'otra@example.com', direccion: 'Secreta 2' }])).error).toBeNull()
    expect((await c2.rpc('mis_datos')).data).toMatchObject({ correo: 'crm@example.com', nombre: 'Del CRM', direccion: 'Calle Uno 1', documento: '12345678' })
    expect((await crear(base([{ id: A.id, cantidad: 1 }], { correo: 'crm@example.com', nombre: 'Del Pedido', entrega: { ...enLima, referencia: 'Puerta azul' } }))).error).toBeNull()
    expect((await c2.rpc('mis_datos')).data).toMatchObject({ nombre: 'Del Pedido', distrito: 'Barranco', direccion: 'Av. Prueba 123', referencia: 'Puerta azul', entrega: 'envio' })
    await adm.from('pedidos').update({ correo: 'x@example.com' }).eq('correo', 'crm@example.com'); await adm.from('crm_clientes').update({ correo_tiendada: 'crm@example.com' }).eq('id', 'T2'); expect((await c2.rpc('mis_datos')).data).toMatchObject({ nombre: '', direccion: '' })
  })
  it('ficha extra: solo el equipo, y limpia lo vacío', async () => {
    const a = { p_id: A.producto_id, p: { caracteristicas: [{ nombre: ' Material ', valor: 'Lona' }, { nombre: '', valor: 'x' }], guia_tallas: [], video: 'qovoDxOPk2Q' } }
    for (const c of [anon, cliente]) expect((await c.rpc('equipo_ficha_extra', a)).error).toBeTruthy()
    expect((await equipo.rpc('equipo_ficha_extra', a)).error).toBeNull(); expect((await equipo.rpc('equipo_ficha_extra', { ...a, p: { video: 'javascript:1' } })).error?.code).toBe('P0001')
    const q = (await anon.rpc('catalogo')).data.productos.find((x: any) => x.id === A.producto_id); expect(q.caracteristicas).toEqual([{ nombre: 'Material', valor: 'Lona' }]); expect(q.video).toBe('qovoDxOPk2Q')
  })
  it('guarda cuándo se aceptó la publicidad', async () => {
    const r = await adm.from('clientes').select('id').limit(1).single(), pon = async (v: boolean) => (await adm.from('clientes').update({ acepta_publicidad: v }).eq('id', r.data!.id).select('publicidad_en').single()).data!.publicidad_en
    await pon(false); expect(await pon(true)).toBeTruthy(); expect(await pon(false)).toBeNull()
  })
})
