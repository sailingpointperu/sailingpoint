// Conexión con los Sheets, órdenes, cotizaciones y comprobantes, con datos inventados y la base LOCAL.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { createClient } from '@supabase/supabase-js'
import { beforeAll, describe, expect, it } from 'vitest'
import { armarComprobante, revisarComprobante } from '@/lib/comprobante'
import { armarCorreo } from '@/lib/correos'
const g = vm.createContext({ Date }) as any; vm.runInContext(readFileSync('integraciones/conexion-web.gs', 'utf8'), g); const J = (x: unknown) => JSON.parse(JSON.stringify(x))
const url = 'http://127.0.0.1:54321', op = { auth: { persistSession: false } }, pub = process.env.LOCAL_PUBLICA ?? 'x', adm = createClient(url, process.env.LOCAL_SECRETA ?? 'x', op), nuevo = () => createClient(url, pub, op)

describe('lectura de las hojas', () => {
  it('números, errores y DNI con cero perdido', () => { expect(g.num_('S/ 1,234.50')).toBe(1234.5); expect(g.num_('221,25 (promo)'.match(/[\d.,]+/)![0])).toBe(221.25); expect(g.texto_('#N/A')).toBeNull(); expect(g.dni_('1234567', 'DNI')).toBe('01234567'); expect(g.persona_('Ana Ruiz', 'Ruiz')).toBe('Ana Ruiz'); expect(g.persona_('Ana', 'Ruiz')).toBe('Ana Ruiz'); expect(g.dni_('1234567', 'CE')).toBe('1234567') })
  it('ventas: el total solo va en la primera línea', () => {
    const v = [['ID Pedido', 'Fecha del pedido', 'Estado', 'Total', 'Producto', 'Cantidad', 'Precio unitario', 'Nombre', 'Apellido'], ['P1', new Date(2026, 0, 5), 'Pagado', 30, 'Cabo', 2, 10, 'Ana', 'Ruiz'], ['P1', new Date(2026, 0, 5), 'Pagado', '', 'Polea', 1, 10, 'Ana', 'Ruiz']]
    expect(J(g.filasVentas_(v)).map((x: any) => [x.id, x.fecha, x.total, x.nombre])).toEqual([['P1#1', '2026-01-05', 30, 'Ana Ruiz'], ['P1#2', '2026-01-05', null, 'Ana Ruiz']]) })
  it('cotización repetida: la última conserva el número', () => { const f = (n: number) => new Date(2026, 1, n); expect(J(g.filasCotizaciones_([['N°', 'FECHA', 'CLIENTE', 'TOTAL USD'], ['CT1', f(1), 'A', 5], ['CT1', f(2), 'A', 6]])).map((x: any) => x.numero)).toEqual(['CT1 (1)', 'CT1']) })
  it('un estado de orden desconocido se avisa, no se adivina', () => { const h = ['SP', 'Marca temporal', 'Nombre cliente', 'Estado Pedido', 'Status Pago'], d = new Date(2026, 1, 1); expect(J(g.filasOrdenes_([h, ['SP0001', d, 'Ana', 'En almacén', 0.5]]))[0]).toMatchObject({ codigo: 'SP0001', estado: 'En almacén', pagado: 0.5 }); expect(() => g.filasOrdenes_([h, ['SP0001', d, 'Ana', 'Otro', 0]])).toThrow('Estado desconocido') })
})
describe('comprobante y correo', () => {
  const p = { numero: 9, nombre: 'Ana <b>', correo: 'a@a.test', subtotal: 100, envio: 4.5, descuento: 7.77, total: 96.73, tipo_cambio: 3.75, comprobante: { tipo: 'boleta' }, entrega: { tipo: 'envio', distrito: 'Miraflores' }, pedido_items: [{ nombre: 'Cabo', detalle: '', precio: 33.33, cantidad: 3 }, { nombre: 'X', detalle: 'M', precio: 0.01, cantidad: 1 }] }
  it('las líneas, la base y el IGV cuadran al centavo', () => { const j = armarComprobante(p, 'boleta', 'BBB1', 1); expect(revisarComprobante(j)).toEqual([]); expect(j.items.reduce((s, i) => s + i.total, 0)).toBeCloseTo(96.73, 8); expect(j).toMatchObject({ tipo_de_comprobante: 2, moneda: 2, cliente_numero_de_documento: '-' }) })
  it('detecta RUC malo y boleta grande sin documento', () => { expect(revisarComprobante(armarComprobante({ ...p, comprobante: { tipo: 'factura', numero: '20123456789', razon: 'X' } }, 'factura', 'FFF1', 1)).join()).toContain('RUC'); const f = (direccion?: string) => armarComprobante({ ...p, comprobante: { tipo: 'factura', numero: '20100070970', razon: 'X', direccion } }, 'factura', 'FFF1', 1); expect(revisarComprobante(f()).join()).toContain('dirección fiscal'); expect(revisarComprobante(f('Av. Prueba 100'))).toEqual([]); expect(f('Av. Prueba 100').cliente_direccion).toBe('Av. Prueba 100'); expect(revisarComprobante(armarComprobante({ ...p, total: 500 }, 'boleta', 'BBB1', 1)).join()).toContain('700') })
  it('el correo escapa lo que escribe el cliente', () => { const m = armarCorreo({ ...p, nombre: '<img>' }, 'pagado'); expect(m.html).not.toContain('<img>'); expect(m.html).toContain('US$ 96.73') })
})
describe.skipIf(!process.env.LOCAL_PUBLICA)('base', () => {
  const eq = nuevo(), jefe = nuevo(); let clave = ''
  const carga = (tipo: string, filas: unknown[], fin = true, k = clave, ini = new Date().toISOString()) => nuevo().rpc('importar_negocio', { p_clave: k, p_tipo: tipo, p_filas: filas, p_inicio: ini, p_fin: fin })
  beforeAll(async () => { for (const [c, rol, x] of [['eq@neg.test', 'equipo', eq], ['jefe@neg.test', 'admin', jefe]] as const) { const { data: u } = await adm.auth.admin.createUser({ email: c, password: 'clave-larga-1', email_confirm: true }); if (u.user) await adm.from('equipo').insert({ user_id: u.user.id, correo: c, nombre: rol, rol }); await x.auth.signInWithPassword({ email: c, password: 'clave-larga-1' }) }
    clave = (await jefe.rpc('equipo_clave_sync')).data })
  it('sin clave válida no entra nada y solo un administrador la crea', async () => { expect((await carga('ventas', [], true, 'mala')).error?.message).toBe('Clave no válida'); expect((await eq.rpc('equipo_clave_sync')).error).toBeTruthy(); expect((await adm.from('claves_sync').select('hash').single()).data!.hash).toBe(createHash('sha256').update(clave).digest('hex')) })
  const venta = (id: string, x = {}) => ({ id, pedido: id.split('#')[0], linea: Number(id.split('#')[1]), fecha: '2026-03-05', estado: 'Entregado', total: 50, producto: 'Cabo', cantidad: 1, precio: 50, nombre: 'José Pérez', medio_pago: 'Tarjeta', entrega: 'Recojo en tienda', ...x })
  it('cargar dos veces no duplica y quita lo que ya no está en la hoja', async () => {
    expect((await carga('ventas', [venta('A#1'), venta('A#2', { total: null }), venta('B#1')])).error).toBeNull(); expect((await carga('ventas', [venta('A#1'), venta('B#1', { total: 70 })])).data).toMatchObject({ quitadas: 1 })
    expect((await eq.from('ventas').select('id,total').order('id')).data).toEqual([{ id: 'A#1', total: 50 }, { id: 'B#1', total: 70 }]) })
  it('costos y resultados: solo administradores; sin cuenta, nada', async () => {
    await carga('ventas_costos', [{ id: 'A#1', costo: 20, venta_sin_igv: 42 }]); await carga('indicadores', [{ id: 'x', anio: 2026, mes: 3, clave: 'margen', valor: .4 }, { id: 'y', anio: 2026, mes: 3, clave: 'visitas', valor: 9 }]); await carga('lista', [{ id: 'Vela X', orden: 1, codigo: 'VX', producto: 'Vela X', proveedor: 'NOB', vigente: 118, stock: 0, exw: 50, lima: 60 }]); await carga('analisis', [{ id: 'q', accion: 'SUBIR', producto: 'Vela X' }])
    for (const t of ['ventas_costos', 'lista_costos', 'analisis']) { expect((await eq.from(t).select('id')).data, t).toEqual([]); expect((await jefe.from(t).select('id')).data!.length, t).toBeGreaterThan(0) }
    expect((await eq.from('indicadores').select('clave')).data).toEqual([{ clave: 'visitas' }])
    for (const t of ['crm_clientes', 'ventas', 'ordenes', 'cotizaciones', 'lista_precios', 'lista_costos', 'indicadores', 'correos', 'claves_sync']) expect((await nuevo().from(t).select('*')).error?.code, t).toBe('42501'); expect((await jefe.from('claves_sync').select('*')).error?.code).toBe('42501') })
  it('inicio: suma, compara y no cuenta dos veces un pedido', async () => { const d = (await eq.rpc('panel_inicio', { p_desde: '2026-03-01', p_hasta: '2026-03-31' })).data; expect(d.kpi.actual).toMatchObject({ ventas: 120, pedidos: 2, clientes: 1 }); expect(d.serie).toHaveLength(31); expect(d.productos[0]).toMatchObject({ n: 'Cabo', u: 2 }); expect((await nuevo().rpc('panel_inicio', { p_desde: '2026-03-01', p_hasta: '2026-03-31' })).error?.code).toBe('42501') })
  const orden = (x = {}) => ({ codigo: 'SP9001', creada: '2026-03-01T00:00:00-05:00', cliente: 'José Pérez', estado: 'Interesado', pagado: 0, ...x })
  it('lo que el equipo cambia en una orden no lo pisa la hoja', async () => {
    await carga('ordenes', [orden()]); await carga('ordenes', [orden({ estado: 'Armando grupo' })]); expect((await eq.from('ordenes').select('estado').eq('codigo', 'SP9001').single()).data!.estado).toBe('Armando grupo')
    expect((await eq.rpc('equipo_orden', { p_codigo: 'SP9001', p: { estado: 'En almacén', pagado: .5 } })).error).toBeNull(); expect((await carga('ordenes', [orden()])).data).toMatchObject({ omitidas: 1 })
    const o = (await eq.from('ordenes').select('*,orden_eventos(texto)').eq('codigo', 'SP9001').single()).data!; expect(o).toMatchObject({ estado: 'En almacén', pagado: .5 }); expect(o.eta).toBeTruthy(); expect(o.orden_eventos.length).toBe(3); expect((await eq.rpc('equipo_orden', { p_codigo: 'SP9001', p: { estado: 'Inventado' } })).error).toBeTruthy() })
  it('cotización: calcula, guarda margen aparte y crea una orden por proveedor una sola vez', async () => {
    const n = (await eq.rpc('equipo_cotizar', { p: { cliente: 'José Pérez', items: [{ lista_id: 'Vela X', producto: 'Vela X', cantidad: 2, precio: 118, descuento: .1, entrega: 'A pedido' }, { producto: 'Mano de obra', cantidad: 1, precio: 10, entrega: 'Stock' }] } })).data; expect(n).toMatch(/^CTW/)
    expect((await eq.from('cotizaciones').select('total,subtotal').eq('numero', n).single()).data).toEqual({ total: 222.4, subtotal: 188.47 }); expect((await eq.from('cotizaciones_costos').select('*').eq('numero', n)).data).toEqual([]); expect((await jefe.from('cotizaciones_costos').select('ganancia').eq('numero', n).single()).data!.ganancia).toBe(60)
    expect((await eq.rpc('equipo_cotizacion_ordenes', { p_numero: n })).data).toBe(1); expect((await eq.rpc('equipo_cotizacion_ordenes', { p_numero: n })).error).toBeTruthy(); expect((await eq.from('ordenes').select('proveedor,valor').eq('cotizacion', n)).data).toEqual([{ proveedor: 'NOB', valor: 212.4 }]) })
  it('un producto oculto entra oculto y no aparece en la tienda', async () => {
    const f = { id: 'OC1', slug: 'oculto-prueba', nombre: 'Oculto', opciones: [], variantes: [{ id: 'OC1', opciones: {}, precio: 10, oferta: null, codigo: 'OCULTO-1', stock: 3 }] }; expect((await carga('productos_ocultos', [f])).error).toBeNull(); expect((await carga('productos_ocultos', [f])).error).toBeNull()
    expect(JSON.stringify((await nuevo().rpc('catalogo')).data)).not.toContain('OC1'); expect((await adm.from('inventario').select('codigo,stock').eq('variante_id', 'OC1').single()).data).toEqual({ codigo: 'OCULTO-1', stock: 3 }) })
})
