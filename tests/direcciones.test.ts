import { expect, it } from 'vitest'
import { ordenar, partir } from '@/lib/direcciones'
const f = (name: string, city: string, x = {}) => ({ properties: { osm_key: 'highway', name, city, countrycode: 'PE', ...x } }), Z = ['Miraflores', 'Santiago de Surco', 'Cercado de Lima']
it('separa calle, número y departamento', () => {
  expect(partir('Av. Larco 345, dpto 502')).toEqual({ calle: 'Avenida Larco', numero: '345', resto: 'dpto 502' })
  expect(partir('jr batallon callao 250')).toEqual({ calle: 'Jirón batallon callao', numero: '250', resto: '' })
  expect(partir('Calle Los Pinos')).toEqual({ calle: 'Calle Los Pinos', numero: '', resto: '' }); expect(partir('Av. 28 de Julio 150').numero).toBe('150')
})
it('conserva el número escrito, prioriza el distrito elegido y no repite calles', () => {
  const l = ordenar([f('Jirón Batallón Callao Norte', 'Santiago de Surco'), f('Jirón Batallón Callao Norte', 'Santiago de Surco'), f('Avenida Uno', 'Miraflores'), f('Rua X', 'Lima', { countrycode: 'BR' }), f('Calle Dos', 'Arequipa')], 'jr batallon callao 250, dpto 3', 'Miraflores', Z)
  expect(l.map(x => [x.texto, x.zona])).toEqual([['Avenida Uno 250, dpto 3', 'Miraflores'], ['Jirón Batallón Callao Norte 250, dpto 3', 'Santiago de Surco'], ['Calle Dos 250, dpto 3', null]])
})
it('usa la calle de un local y reconoce el Cercado', () => { expect(ordenar([f('Tienda', 'Lima', { osm_key: 'shop', street: 'Jirón de la Unión' })], 'jiron de la union 300', '', Z)).toEqual([{ texto: 'Jirón de la Unión 300', distrito: 'Lima', zona: 'Cercado de Lima' }]) })
