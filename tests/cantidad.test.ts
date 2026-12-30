import { createClient } from '@supabase/supabase-js'
import { expect, test } from 'vitest'
import { precioPor, unidad } from '../src/lib/reglas'
const T = [{ desde: 2, precio: 9 }, { desde: 5, precio: 7.5 }, { desde: 8, precio: 12 }]
test('el precio por cantidad baja por tramos y nunca sube', () => {
  expect([1, 2, 4, 5, 8, 100].map(n => precioPor(10, T, n))).toEqual([10, 9, 9, 7.5, 7.5, 7.5]); expect(precioPor(5, T, 100)).toBe(5); expect(precioPor(10, undefined, 9)).toBe(10); expect(unidad({ precio: 10, cantidad: 5, porCantidad: T })).toBe(7.5)
})
const pub = process.env.LOCAL_PUBLICA ?? '', op = { auth: { persistSession: false } }, db = createClient('http://127.0.0.1:54321', pub || 'x', op), adm = createClient('http://127.0.0.1:54321', process.env.LOCAL_SECRETA || 'x', op)
const pedir = async (id: string, cantidad: number) => { const { data, error } = await db.rpc('crear_pedido', { p: { nombre: 'Cliente Ficticio', correo: 'cantidad@example.com', celular: '999999999', items: [{ id, cantidad, precio: 0.01 }], entrega: { tipo: 'recojo' }, comprobante: { tipo: 'boleta' }, medio_pago: 'tarjeta' } }); expect(error).toBeNull(); return Number(data.total) }
test.skipIf(!pub)('el pedido cobra el precio por cantidad que muestra la web', async () => {
  const { data: vs } = await adm.from('variantes').select('id,precio').eq('producto_id', 'PR-476B6E89').order('orden'), v = vs![0]
  await adm.from('inventario').update({ stock: 60 }).eq('variante_id', v.id)
  const c = (await db.rpc('catalogo')).data.productos.find((p: any) => p.id === 'PR-476B6E89'); expect(c.porCantidad).toEqual([{ desde: 15, precio: 1.2 }])
  expect(await pedir(v.id, 14)).toBeCloseTo(14 * Number(v.precio), 2); expect(await pedir(v.id, 15)).toBeCloseTo(18, 2)
  expect((await db.rpc('equipo_por_cantidad', { p_id: 'PR-476B6E89', p_tramos: [] })).error).toBeTruthy(); expect((await db.rpc('equipo_guardar_ficha', { p: {}, p_extra: {}, p_tramos: [] })).error).toBeTruthy(); expect((await db.rpc('precio_por', { p_base: 1, p_tramos: [], p_n: 1 })).error).toBeTruthy()
})
