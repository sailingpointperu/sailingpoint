// Pruebas contra la base LOCAL (scripts/local-db.sh). Se saltan si no está encendida.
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
})
