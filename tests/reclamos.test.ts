import { afterEach, describe, expect, it, vi } from 'vitest'
import { emitir, leerNubefact } from '../src/lib/comprobante'
import { armarHoja } from '../src/lib/correos'
import { diaHoja, diasPara, numeroHoja } from '../src/lib/reclamos'
const ped: any = { numero: 1, nombre: 'Ana', correo: 'a@example.com', subtotal: 20, envio: 0, descuento: 0, total: 20, tipo_cambio: 3.5, comprobante: { tipo: 'boleta' }, pedido_items: [{ nombre: 'Polea', detalle: '', precio: 20, cantidad: 1 }] }
const c = { tipo: 'boleta' as const, serie: 'BBB1', numero: 7, pedido: ped }, ops: string[] = []
const simular = (...rs: any[]) => { ops.length = 0; vi.stubGlobal('fetch', async (_: string, o: any) => { ops.push(JSON.parse(o.body).operacion); const r = rs.shift(); if (r === 'corte') throw new Error('red'); return { ok: !r.errors, status: r.errors ? 400 : 200, json: async () => r } }) }
afterEach(() => vi.unstubAllGlobals())
const bien = { enlace_del_pdf: 'https://x/a.pdf', aceptada_por_sunat: true }
describe('comprobantes: reintentos', () => {
  it('distingue emitido, en proceso y rechazado', () => {
    expect(leerNubefact(true, 200, bien).sunat).toBe('aceptado'); expect(leerNubefact(true, 200, { enlace_del_pdf: 'x', aceptada_por_sunat: false, sunat_responsecode: null }).sunat).toBe('en_proceso')
    const r = leerNubefact(true, 200, { enlace_del_pdf: 'x', aceptada_por_sunat: false, sunat_responsecode: '2800', sunat_description: 'Dato inválido' }); expect(r.sunat).toBe('rechazado'); expect(r.error).toContain('2800')
    expect(leerNubefact(false, 400, { errors: 'formato', codigo: 20 }).sunat).toBe('revisar'); expect(leerNubefact(false, 500, null).sunat).toBeUndefined()
  })
  it('tras un corte consulta antes de reenviar', async () => {
    simular('corte'); expect((await emitir(c, false, 'u', 't')).error).toMatch(/no respondió/)
    simular(bien); expect((await emitir(c, true, 'u', 't')).sunat).toBe('aceptado'); expect(ops).toEqual(['consultar_comprobante'])
    simular({ errors: 'no existe', codigo: 24 }, bien); await emitir(c, true, 'u', 't'); expect(ops).toEqual(['consultar_comprobante', 'generar_comprobante'])
    simular({ errors: 'ya existe', codigo: 23 }, bien); expect((await emitir(c, false, 'u', 't')).sunat).toBe('aceptado'); expect(ops).toEqual(['generar_comprobante', 'consultar_comprobante'])
    simular('corte'); await emitir(c, true, 'u', 't'); expect(ops).toEqual(['consultar_comprobante'])
  })
  it('un dato malo no se envía y lo revisa una persona', async () => { simular(); expect((await emitir({ ...c, pedido: { ...ped, total: 0 } }, false, 'u', 't')).sunat).toBe('revisar'); expect(ops).toEqual([]) })
})
describe('hoja de reclamación', () => {
  const r: any = { id: 'x', numero: 12, prueba: false, creado: '2027-01-01T03:00:00Z', nombre: '<b>Ana</b>', domicilio: 'd', tipo_doc: 'DNI', documento: '1', telefono: '9', correo: 'a@a.aa', apoderado: null, bien: 'producto', descripcion: 'x', pedido: null, monto: null, moneda: 'USD', tipo: 'queja', detalle: 'x', solicitud: 'x' }
  it('número con el año de Lima, fechas y plazo', () => { expect(numeroHoja(r)).toBe('000000012-2026'); expect(numeroHoja({ ...r, prueba: true })).toMatch(/^PRUEBA-/); expect(diaHoja('2027-01-05')).toBe('05/01/2027'); expect(diasPara('2027-01-05', new Date('2027-01-03T03:00:00Z'))).toBe(3) })
  it('el correo no interpreta HTML', () => { const h = armarHoja(r).html; expect(h).not.toContain('<b>Ana'); expect(h).toContain('&lt;b&gt;Ana') })
})
